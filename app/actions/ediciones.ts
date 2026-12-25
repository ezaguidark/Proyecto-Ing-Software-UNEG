"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSubsistema1WriteAccess } from "@/utils/supabase/auth";

export type EdicionFormState = {
  error: string | null;
  success: string | null;
};

function validarIsbn(rawIsbn: string): { valido: boolean; motivo?: string } {
  const limpio = rawIsbn.replace(/[\s-]/g, "").toUpperCase();

  // Validación ISBN-13 (módulo 10 con pesos alternos 1 y 3)
  if (/^\d{13}$/.test(limpio)) {
    if (!limpio.startsWith("978") && !limpio.startsWith("979")) {
      return {
        valido: false,
        motivo: "Un código ISBN-13 debe comenzar por 978 o 979.",
      };
    }

    let suma = 0;
    for (let i = 0; i < 12; i++) {
      const digito = Number(limpio[i]);
      suma += i % 2 === 0 ? digito : digito * 3;
    }

    const digitoEsperado = (10 - (suma % 10)) % 10;
    if (Number(limpio[12]) !== digitoEsperado) {
      return {
        valido: false,
        motivo: `El dígito verificador del ISBN-13 es inválido (debería terminar en ${digitoEsperado}).`,
      };
    }

    return { valido: true };
  }

  // Validación ISBN-10 (módulo 11 con pesos descendentes 10..1)
  if (/^\d{9}[\dX]$/.test(limpio)) {
    let suma = 0;
    for (let i = 0; i < 9; i++) {
      suma += Number(limpio[i]) * (10 - i);
    }
    suma += limpio[9] === "X" ? 10 : Number(limpio[9]);

    if (suma % 11 !== 0) {
      return {
        valido: false,
        motivo: "El dígito verificador del ISBN-10 es inválido.",
      };
    }

    return { valido: true };
  }

  return {
    valido: false,
    motivo:
      "Ingresa un ISBN-13 (13 dígitos, ej. 978-980-12-3456-2) o un ISBN-10 válido.",
  };
}

const edicionEditableSchema = z.object({
  precio_venta_publico: z.coerce
    .number()
    .positive("El precio de venta al público (PVP) debe ser mayor a $0.00."),
  estado_catalogo: z.enum(["Activa", "En riesgo", "Out-of-print"]),
});

const edicionSchema = edicionEditableSchema
  .extend({
    id_obra: z.string().uuid("Selecciona una obra válida del catálogo."),
    isbn: z
      .string()
      .trim()
      .toUpperCase()
      .max(20, "El ISBN no puede exceder los 20 caracteres."),
    formato: z.enum([
      "Tapa dura",
      "Bolsillo",
      "Ebook",
      "Audiolibro",
      "Club de lectores",
    ]),
    stock_actual_almacen: z.coerce
      .number()
      .int("El stock debe ser un número entero.")
      .min(0, "El stock en almacén no puede ser negativo."),
  })
  .superRefine((data, ctx) => {
    const check = validarIsbn(data.isbn);
    if (!check.valido) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["isbn"],
        message: check.motivo ?? "El código ISBN no es válido.",
      });
    }
  });

const updateEdicionSchema = edicionEditableSchema.extend({
  id_edicion: z.string().uuid("Identificador de edición inválido."),
});

export async function createEdicionAction(
  _prevState: EdicionFormState,
  formData: FormData,
): Promise<EdicionFormState> {
  const access = await requireSubsistema1WriteAccess();
  if (!access.ok) {
    return {
      error: "No tienes permisos para registrar ediciones en el catálogo.",
      success: null,
    };
  }

  const parsed = edicionSchema.safeParse({
    id_obra: formData.get("id_obra"),
    isbn: formData.get("isbn"),
    formato: formData.get("formato"),
    precio_venta_publico: formData.get("precio_venta_publico"),
    stock_actual_almacen: formData.get("stock_actual_almacen"),
    estado_catalogo: formData.get("estado_catalogo"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos de la edición.",
      success: null,
    };
  }

  const { error: insertError } = await access.session.supabase
    .from("ediciones")
    .insert(parsed.data);

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        error: `El ISBN ${parsed.data.isbn} ya está asignado a otra edición en el catálogo.`,
        success: null,
      };
    }
    return { error: insertError.message, success: null };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/contratos");
  return {
    error: null,
    success: `Edición (${parsed.data.formato} · ${parsed.data.isbn}) registrada con éxito.`,
  };
}

/**
 * Actualiza únicamente los campos comerciales editables de una edición
 * (precio_venta_publico y estado_catalogo). El ISBN, la obra, el formato y
 * el stock (controlado por movimientos_inventario) permanecen inmutables.
 */
export async function updateEdicionAction(
  _prevState: EdicionFormState,
  formData: FormData,
): Promise<EdicionFormState> {
  const access = await requireSubsistema1WriteAccess();
  if (!access.ok) {
    return {
      error: "No tienes permisos para editar ediciones en el catálogo.",
      success: null,
    };
  }

  const parsed = updateEdicionSchema.safeParse({
    id_edicion: formData.get("id_edicion"),
    precio_venta_publico: formData.get("precio_venta_publico"),
    estado_catalogo: formData.get("estado_catalogo"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos de la edición.",
      success: null,
    };
  }

  const { error: updateError } = await access.session.supabase
    .from("ediciones")
    .update({
      precio_venta_publico: parsed.data.precio_venta_publico,
      estado_catalogo: parsed.data.estado_catalogo,
    })
    .eq("id_edicion", parsed.data.id_edicion);

  if (updateError) {
    return { error: updateError.message, success: null };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/contratos");
  return {
    error: null,
    success: "Edición actualizada (PVP y estado en catálogo).",
  };
}
