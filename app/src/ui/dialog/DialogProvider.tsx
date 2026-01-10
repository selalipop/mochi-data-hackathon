import { createContext, type ReactNode, useCallback, useState } from "react";
import { Dialog } from "./DialogModals";

export interface DialogOptions {
  title: string;
  message: string;
}

export interface ConfirmOptions extends DialogOptions {
  okButtonTitle?: string;
  cancelButtonTitle?: string;
}

export interface PromptOptions extends ConfirmOptions {
  inputPlaceholder?: string;
  defaultValue?: string;
}

type DialogState =
  | { type: null }
  | { type: "alert"; options: DialogOptions; resolve: () => void }
  | { type: "confirm"; options: ConfirmOptions; resolve: (value: boolean) => void }
  | {
      type: "prompt";
      options: PromptOptions;
      inputValue: string;
      resolve: (value: string | null) => void;
    };

interface DialogContextValue {
  showAlert: (options: DialogOptions) => Promise<void>;
  showConfirm: (options: ConfirmOptions) => Promise<boolean>;
  showPrompt: (options: PromptOptions) => Promise<string | null>;
}

export const DialogContext = createContext<DialogContextValue | null>(null);

interface DialogProviderProps {
  children: ReactNode;
}

export function DialogProvider({ children }: DialogProviderProps) {
  const [state, setState] = useState<DialogState>({ type: null });

  const closeDialog = useCallback(() => {
    setState({ type: null });
  }, []);

  const showAlert = useCallback((options: DialogOptions): Promise<void> => {
    return new Promise((resolve) => {
      setState({ type: "alert", options, resolve });
    });
  }, []);

  const showConfirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setState({ type: "confirm", options, resolve });
    });
  }, []);

  const showPrompt = useCallback((options: PromptOptions): Promise<string | null> => {
    return new Promise((resolve) => {
      setState({
        type: "prompt",
        options,
        inputValue: options.defaultValue ?? "",
        resolve,
      });
    });
  }, []);

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm, showPrompt }}>
      {children}
      {state.type === "alert" && (
        <Dialog.AlertModal
          isOpen
          title={state.options.title}
          message={state.options.message}
          onClose={() => {
            state.resolve();
            closeDialog();
          }}
        />
      )}
      {state.type === "confirm" && (
        <Dialog.ConfirmModal
          isOpen
          title={state.options.title}
          message={state.options.message}
          okButtonTitle={state.options.okButtonTitle}
          cancelButtonTitle={state.options.cancelButtonTitle}
          onConfirm={() => {
            state.resolve(true);
            closeDialog();
          }}
          onCancel={() => {
            state.resolve(false);
            closeDialog();
          }}
        />
      )}
      {state.type === "prompt" && (
        <Dialog.PromptModal
          isOpen
          title={state.options.title}
          message={state.options.message}
          okButtonTitle={state.options.okButtonTitle}
          cancelButtonTitle={state.options.cancelButtonTitle}
          inputPlaceholder={state.options.inputPlaceholder}
          inputValue={state.inputValue}
          onInputChange={(value) => {
            setState((prev) => (prev.type === "prompt" ? { ...prev, inputValue: value } : prev));
          }}
          onConfirm={() => {
            state.resolve(state.inputValue);
            closeDialog();
          }}
          onCancel={() => {
            state.resolve(null);
            closeDialog();
          }}
        />
      )}
    </DialogContext.Provider>
  );
}
