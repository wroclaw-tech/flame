import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Nie ma takiej propozycji</EmptyTitle>
          <EmptyDescription>Sprawdź, czy cały odnośnik z wiadomości został skopiowany.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
