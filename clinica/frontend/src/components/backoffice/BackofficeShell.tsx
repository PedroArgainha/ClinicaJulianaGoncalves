"use client";

import { useEffect } from "react";

export default function BackofficeShell({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    document.body.classList.add("backoffice");
    return () => {
      document.body.classList.remove("backoffice");
    };
  }, []);

  return <>{children}</>;
}
