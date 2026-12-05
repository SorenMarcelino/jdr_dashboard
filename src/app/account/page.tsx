"use client"

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { useTranslations } from "next-intl";
import { Navbar } from "@/components/navbar";
import { CredentialsForm } from "@/components/account/credentials-form";
import { API_URL } from "@/lib/api";

type Account = { username: string; mustChangePassword: boolean };

export default function AccountPage() {
    const router = useRouter();
    const t = useTranslations("auth.account");
    const [account, setAccount] = useState<Account | null>(null);

    useEffect(() => {
        axios.post(`${API_URL}/auth/verify`, {}, { withCredentials: true })
            .then(({ data }) => {
                if (data.status) {
                    setAccount({
                        username: data.user.username,
                        mustChangePassword: Boolean(data.user.mustChangePassword),
                    });
                } else {
                    router.replace("/login");
                }
            })
            .catch(() => router.replace("/login"));
    }, [router]);

    return (
        <>
            <Navbar />
            <main className="min-h-svh bg-muted">
                <div className="mx-auto max-w-lg p-6 md:p-10">
                    {account ? (
                        <CredentialsForm username={account.username} forced={account.mustChangePassword} />
                    ) : (
                        <p className="text-center text-muted-foreground">{t("loading")}</p>
                    )}
                </div>
            </main>
        </>
    );
}
