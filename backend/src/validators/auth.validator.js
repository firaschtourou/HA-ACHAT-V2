const { z } = require("zod");

const emailSchema = z
    .string()
    .trim()
    .email("Adresse email invalide.")
    .max(255);

const passwordSchema = z
    .string()
    .min(
        8,
        "Le mot de passe doit contenir au moins 8 caractères."
    )
    .max(
        128,
        "Le mot de passe ne doit pas dépasser 128 caractères."
    )
    .regex(
        /[A-Z]/,
        "Le mot de passe doit contenir au moins une majuscule."
    )
    .regex(
        /[a-z]/,
        "Le mot de passe doit contenir au moins une minuscule."
    )
    .regex(
        /[0-9]/,
        "Le mot de passe doit contenir au moins un chiffre."
    );

const loginSchema = z.object({
    email: emailSchema,
    password: z
        .string()
        .min(1)
        .max(128),
});

const changePasswordSchema = z
    .object({
        currentPassword: z
            .string()
            .min(1)
            .max(128),

        newPassword: passwordSchema,

        confirmPassword: z
            .string()
            .min(1)
            .max(128),
    })
    .refine(
        (data) =>
            data.newPassword === data.confirmPassword,
        {
            message:
                "Les mots de passe ne correspondent pas.",
            path: ["confirmPassword"],
        }
    );

const forgotPasswordSchema = z.object({
    email: emailSchema,
});

const verifyResetCodeSchema = z.object({
    email: emailSchema,

    code: z
        .string()
        .regex(
            /^\d{6}$/,
            "Le code doit contenir exactement 6 chiffres."
        ),
});

const resetPasswordSchema = z
    .object({
        resetToken: z
            .string()
            .min(32)
            .max(128),

        newPassword: passwordSchema,

        confirmPassword: z
            .string()
            .min(1)
            .max(128),
    })
    .refine(
        (data) =>
            data.newPassword ===
            data.confirmPassword,
        {
            message:
                "Les mots de passe ne correspondent pas.",
            path: ["confirmPassword"],
        }
    );

const updateProfileSchema = z.object({
    firstName: z
        .string({
            required_error: "Le prénom est obligatoire.",
        })
        .trim()
        .min(1, "Le prénom est obligatoire.")
        .max(100, "Le prénom ne doit pas dépasser 100 caractères."),

    lastName: z
        .string({
            required_error: "Le nom est obligatoire.",
        })
        .trim()
        .min(1, "Le nom est obligatoire.")
        .max(100, "Le nom ne doit pas dépasser 100 caractères."),
});

module.exports = {
    loginSchema,
    changePasswordSchema,
    forgotPasswordSchema,
    verifyResetCodeSchema,
    resetPasswordSchema,
    updateProfileSchema,
};
