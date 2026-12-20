"use client";

import * as React from "react";
import * as ToastPrimitives from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { isRtlLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ToastProvider = ToastPrimitives.Provider;

const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Viewport
    ref={ref}
    className={cn(
      "fixed bottom-40 lg:bottom-28 end-4 z-[100] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]",
      className
    )}
    {...props}
  />
));
ToastViewport.displayName = ToastPrimitives.Viewport.displayName;

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root> & {
    variant?: "default" | "destructive";
  }
>(({ className, variant = "default", ...props }, ref) => (
  <ToastPrimitives.Root
    ref={ref}
    className={cn(
      "flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg text-sm font-medium",
      "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-4 data-[state=open]:fade-in",
      "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right-4 rtl:data-[state=closed]:slide-out-to-left-4 data-[state=closed]:fade-out",
      "transition-all duration-200",
      variant === "destructive"
        ? "bg-red-600 text-white border-red-500"
        : "bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-stone-200 dark:border-gray-700",
      className
    )}
    {...props}
  />
));
Toast.displayName = ToastPrimitives.Root.displayName;

const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title ref={ref} className={cn("flex-1", className)} {...props} />
));
ToastTitle.displayName = ToastPrimitives.Title.displayName;

const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => {
  const t = useTranslations("common");
  return (
  <ToastPrimitives.Close
    ref={ref}
    aria-label={t("dismiss")}
    className={cn("rounded-md p-0.5 opacity-60 hover:opacity-100 transition-opacity", className)}
    {...props}
  >
    <X className="w-3.5 h-3.5" aria-hidden="true" />
  </ToastPrimitives.Close>
  );
});
ToastClose.displayName = ToastPrimitives.Close.displayName;

// Toaster — place once in the root layout
interface ToastItem {
  id: string;
  title: string;
  variant?: "default" | "destructive";
}

type ToastFn = (title: string, variant?: "default" | "destructive") => void;

// Global imperative API
let addToast: ToastFn = () => {};

export function toast(title: string, variant?: "default" | "destructive") {
  addToast(title, variant);
}

export function Toaster() {
  const locale = useLocale();
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    addToast = (title, variant = "default") => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, title, variant }]);
    };
    return () => { addToast = () => {}; };
  }, []);

  // Toasts sit at the end edge; swipe them off towards it.
  const rtl = isRtlLocale(locale);
  return (
    <ToastProvider swipeDirection={rtl ? "left" : "right"} duration={3500}>
      {toasts.map(({ id, title, variant }) => (
        <Toast key={id} variant={variant} onOpenChange={(open) => {
          if (!open) setToasts((prev) => prev.filter((t) => t.id !== id));
        }}>
          <ToastTitle>{title}</ToastTitle>
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}
