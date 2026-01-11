import { Button } from "@heroui/react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Trash2 } from "lucide-react";
import { orpc } from "@/lib/orpc/query";
import { useDialog } from "../dialog/useDialog";

interface ChatHeaderProps {
  title: string;
  chatId: string;
}

export function ChatHeader({ title, chatId }: ChatHeaderProps) {
  const navigate = useNavigate();
  const dialog = useDialog();

  const deleteMutation = useMutation({
    ...orpc.chat.delete.mutationOptions(),
    onSuccess: () => {
      navigate({ to: "/chats" });
    },
  });

  const handleDelete = async () => {
    const confirmed = await dialog.confirm({
      title: "Delete Chat",
      message: "Delete this chat? This cannot be undone.",
      okButtonTitle: "Delete",
      cancelButtonTitle: "Cancel",
    });

    if (confirmed) {
      deleteMutation.mutate({ chatId });
    }
  };

  return (
    <header
      className="flex h-header items-center gap-3 border-b border-border px-4"
      data-testid="chat-header"
    >
      <Link
        to="/chats"
        className="text-muted hover:text-foreground transition-colors"
        data-testid="back-button"
      >
        <ChevronLeft className="h-5 w-5" />
      </Link>
      <h1 className="flex-1 text-lg font-medium text-foreground truncate" data-testid="chat-title">
        {title}
      </h1>
      <Button
        isIconOnly
        variant="ghost"
        onPress={handleDelete}
        isDisabled={deleteMutation.isPending}
        className="text-muted hover:text-danger"
        data-testid="delete-chat-button"
      >
        <Trash2 className="h-5 w-5" />
      </Button>
    </header>
  );
}
