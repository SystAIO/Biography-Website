"use client";

import { useParams } from "next/navigation";
import BiographyForm from "@/app/components/submit/BiographyForm";

export default function EditBiographyPage() {
  const params = useParams<{ id: string }>();
  return <BiographyForm id={params.id} />;
}
