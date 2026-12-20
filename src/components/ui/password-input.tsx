"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// A password field with a show/hide toggle. Showing the password replaces a
// "confirm password" field: people can check what they typed instead.
export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type"> & { defaultVisible?: boolean }>(
  ({ className, defaultVisible = false, ...props }, ref) => {
    const t = useTranslations("auth");
    const [visible, setVisible] = React.useState(defaultVisible);
    return (
      <div className="relative">
        <Input
          ref={ref}
          type={visible ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn("pe-10", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
          title={visible ? t("hidePassword") : t("showPassword")}
          className="absolute end-1 top-1/2 -translate-y-1/2 rounded-md p-2 text-gray-400 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
