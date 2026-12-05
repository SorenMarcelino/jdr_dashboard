"use client"

import React, { useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import axios from "axios"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import { API_URL } from "@/lib/api"
import { createCredentialsSchema, type CredentialsValues } from "@/lib/validation/auth"

type ServerFieldError = { path?: string; code?: string; message?: string }

const FORM_FIELDS = ["newUsername", "currentPassword", "newPassword"] as const

/**
 * Changement de pseudo et/ou de mot de passe. En mode `forced` (mot de passe
 * provisoire), le nouveau mot de passe est obligatoire.
 */
export function CredentialsForm({ username, forced }: { username: string; forced: boolean }) {
    const t = useTranslations("auth.account")
    const tErrors = useTranslations("auth.errors")
    const tServer = useTranslations("auth.serverErrors")
    const [error, setError] = useState("")
    const [success, setSuccess] = useState(false)

    const schema = useMemo(
        () => createCredentialsSchema(tErrors, { currentUsername: username, forced }),
        [tErrors, username, forced]
    )

    const form = useForm<CredentialsValues>({
        resolver: zodResolver(schema),
        defaultValues: { newUsername: username, currentPassword: "", newPassword: "", confirmPassword: "" },
    })

    const serverMessage = (e: ServerFieldError) =>
        e.code && tServer.has(e.code) ? tServer(e.code) : t("genericError")

    const onSubmit = async (values: CredentialsValues) => {
        setError("")
        const payload: Record<string, string> = { currentPassword: values.currentPassword }
        if (values.newUsername !== username) payload.newUsername = values.newUsername
        if (values.newPassword) payload.newPassword = values.newPassword

        try {
            await axios.patch(`${API_URL}/auth/credentials`, payload, { withCredentials: true })
            setSuccess(true)
            // Navigation dure : recharge l'état d'auth (navbar, sockets) avec
            // la nouvelle session.
            setTimeout(() => {
                window.location.href = "/user"
            }, 1200)
        } catch (err) {
            if (!axios.isAxiosError(err)) {
                setError(t("genericError"))
                return
            }
            if (err.response?.status === 429) {
                setError(t("tooManyAttempts"))
                return
            }
            const fieldErrors: ServerFieldError[] = err.response?.data?.errors ?? []
            const placed = fieldErrors.filter((e) =>
                FORM_FIELDS.includes(e.path as (typeof FORM_FIELDS)[number])
            )
            if (placed.length === 0) {
                setError(serverMessage({ code: err.response?.data?.code }))
                return
            }
            for (const e of placed) {
                form.setError(e.path as (typeof FORM_FIELDS)[number], { message: serverMessage(e) })
            }
        }
    }

    const submitting = form.formState.isSubmitting || success

    return (
        <Card>
            <CardHeader>
                <CardTitle>{forced ? t("forcedTitle") : t("title")}</CardTitle>
                <CardDescription>{forced ? t("forcedSubtitle") : t("subtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form className="flex flex-col gap-5" onSubmit={form.handleSubmit(onSubmit)} noValidate>
                        <FormField
                            control={form.control}
                            name="newUsername"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("username")}</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="text"
                                            autoComplete="username"
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            spellCheck={false}
                                            maxLength={30}
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormDescription>{t("usernameHint")}</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="currentPassword"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{forced ? t("currentPasswordForced") : t("currentPassword")}</FormLabel>
                                    <FormControl>
                                        <Input type="password" autoComplete="current-password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="newPassword"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{forced ? t("newPassword") : t("newPasswordOptional")}</FormLabel>
                                    <FormControl>
                                        <Input type="password" autoComplete="new-password" {...field} />
                                    </FormControl>
                                    <FormDescription>{t("newPasswordHint")}</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="confirmPassword"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("confirmPassword")}</FormLabel>
                                    <FormControl>
                                        <Input type="password" autoComplete="new-password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {error && (
                            <div className="rounded-md bg-destructive/15 px-4 py-3 text-sm text-destructive">
                                {error}
                            </div>
                        )}
                        {success && (
                            <div className="rounded-md bg-primary/10 px-4 py-3 text-sm">{t("success")}</div>
                        )}

                        <Button type="submit" disabled={submitting}>
                            {submitting ? t("submitting") : t("submit")}
                        </Button>
                    </form>
                </Form>
            </CardContent>
        </Card>
    )
}
