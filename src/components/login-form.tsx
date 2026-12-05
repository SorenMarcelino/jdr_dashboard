"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { useRouter } from "next/navigation"
import React, { useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import axios from "axios"
import { useTranslations } from "next-intl"
import { API_URL, resetAuthState } from "@/lib/api"
import { createLoginSchema, type LoginValues } from "@/lib/validation/auth"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter()
  const [error, setError] = useState("")
  const t = useTranslations("auth.login")
  const tErrors = useTranslations("auth.errors")

  const loginSchema = useMemo(() => createLoginSchema(tErrors), [tErrors])

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  })

  const onSubmit = async (values: LoginValues) => {
    setError("")
    try {
      const { data } = await axios.post(
        `${API_URL}/auth/login`,
        values,
        { headers: { "Content-Type": "application/json" }, withCredentials: true }
      )

      if (data.success) {
        resetAuthState()
        // Mot de passe provisoire : il faut le remplacer avant tout le reste.
        router.push(data.user?.mustChangePassword ? "/account" : "/user")
      } else {
        setError(t("genericError"))
      }
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      const code = axios.isAxiosError(err) ? err.response?.data?.code : undefined
      if (status === 429) setError(t("tooManyAttempts"))
      else if (code === "TEMP_PASSWORD_EXPIRED") setError(t("tempPasswordExpired"))
      else if (status === 401 || status === 400) setError(t("genericError"))
      else setError(t("serverError"))
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="grid p-0 md:grid-cols-2">
          <Form {...form}>
            <form className="p-6 md:p-8" onSubmit={form.handleSubmit(onSubmit)}>
              <div className="flex flex-col gap-6">
                <div className="flex flex-col items-center text-center">
                  <h1 className="text-2xl font-bold">{t("title")}</h1>
                  <p className="text-balance text-muted-foreground">
                    {t("subtitle")}
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="username"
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
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("password")}</FormLabel>
                      <FormControl>
                        <Input type="password" autoComplete="current-password" {...field} />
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

                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? t("submitting") : t("submit")}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  {t("noAccount")}
                </p>
              </div>
            </form>
          </Form>
          <div className="relative hidden bg-gradient-to-br from-primary/20 via-muted to-primary/5 md:block" />
        </CardContent>
      </Card>
      <div className="text-balance text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary">
        {t.rich("termsNotice", {
          terms: (chunks) => <a href="#">{chunks}</a>,
          privacy: (chunks) => <a href="#">{chunks}</a>,
        })}
      </div>
    </div>
  )
}
