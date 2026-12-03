import { redirect } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

export default async function GuestCapturePage({ params }: Props) {
  const { id } = await params;
  redirect(`/guests/${id}/record`);
}
