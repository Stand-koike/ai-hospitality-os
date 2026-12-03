import { redirect } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

export default async function GuestTimelinePage({ params }: Props) {
  const { id } = await params;
  redirect(`/guests/${id}`);
}
