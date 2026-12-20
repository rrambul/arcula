"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { IconUsers as Users } from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/** For an admin: the way to the page that manages the install's users and invites. */
export function SettingsUsersSection() {
  const t = useTranslations("settings");

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("users")}
        </CardTitle>
        <CardDescription>{t("usersDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant="outline">
          <Link href="/settings/users">
            <Users aria-hidden className="mr-2 h-4 w-4" />
            {t("manageUsers")}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
