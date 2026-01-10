import { Button, Input, Modal } from "@heroui/react";
import type { ReactNode } from "react";

// Shared button components
interface ButtonProps {
  onPress: () => void;
  children?: ReactNode;
}

function OkButton({ onPress, children = "OK" }: ButtonProps) {
  return <Button onPress={onPress}>{children}</Button>;
}

function CancelButton({ onPress, children = "Cancel" }: ButtonProps) {
  return (
    <Button variant="secondary" onPress={onPress}>
      {children}
    </Button>
  );
}

// Modal props
interface AlertModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  okButtonTitle?: string | undefined;
  onClose: () => void;
}

function AlertModal({ isOpen, title, message, okButtonTitle, onClose }: AlertModalProps) {
  return (
    <Modal.Container
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      placement="center"
    >
      <Modal.Dialog className="min-w-40 sm:min-w-70 w-80">
        <Modal.Header>
          <Modal.Heading>{title}</Modal.Heading>
        </Modal.Header>
        <Modal.Body>
          <p>{message}</p>
        </Modal.Body>
        <Modal.Footer>
          <OkButton onPress={onClose}>{okButtonTitle}</OkButton>
        </Modal.Footer>
      </Modal.Dialog>
    </Modal.Container>
  );
}

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  okButtonTitle?: string | undefined;
  cancelButtonTitle?: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmModal({
  isOpen,
  title,
  message,
  okButtonTitle,
  cancelButtonTitle,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal.Container
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
      isDismissable
      placement="center"
    >
      <Modal.Dialog className="min-w-40 sm:min-w-70 w-80">
        <Modal.Header>
          <Modal.Heading>{title}</Modal.Heading>
        </Modal.Header>
        <Modal.Body>
          <p>{message}</p>
        </Modal.Body>
        <Modal.Footer>
          <CancelButton onPress={onCancel}>{cancelButtonTitle}</CancelButton>
          <OkButton onPress={onConfirm}>{okButtonTitle}</OkButton>
        </Modal.Footer>
      </Modal.Dialog>
    </Modal.Container>
  );
}

interface PromptModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  okButtonTitle?: string | undefined;
  cancelButtonTitle?: string | undefined;
  inputPlaceholder?: string | undefined;
  inputValue: string;
  onInputChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

function PromptModal({
  isOpen,
  title,
  message,
  okButtonTitle,
  cancelButtonTitle,
  inputPlaceholder,
  inputValue,
  onInputChange,
  onConfirm,
  onCancel,
}: PromptModalProps) {
  return (
    <Modal.Container
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
      isDismissable
      placement="center"
    >
      <Modal.Dialog className="min-w-40 sm:min-w-70 w-80">
        <Modal.Header>
          <Modal.Heading>{title}</Modal.Heading>
        </Modal.Header>
        <Modal.Body>
          <p>{message}</p>
          <Input
            className="mt-4"
            placeholder={inputPlaceholder ?? ""}
            value={inputValue}
            onChange={(e) => {
              onInputChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onConfirm();
              }
            }}
            autoFocus
          />
        </Modal.Body>
        <Modal.Footer>
          <CancelButton onPress={onCancel}>{cancelButtonTitle}</CancelButton>
          <OkButton onPress={onConfirm}>{okButtonTitle}</OkButton>
        </Modal.Footer>
      </Modal.Dialog>
    </Modal.Container>
  );
}

// Compound component export
export const Dialog = {
  AlertModal,
  ConfirmModal,
  PromptModal,
  OkButton,
  CancelButton,
};
