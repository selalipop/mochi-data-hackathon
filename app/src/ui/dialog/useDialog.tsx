import { Capacitor } from "@capacitor/core";
import { Dialog } from "@capacitor/dialog";
import { useContext, useMemo } from "react";
import {
  type ConfirmOptions,
  DialogContext,
  type DialogOptions,
  type PromptOptions,
} from "./DialogProvider";

export type { DialogOptions, ConfirmOptions, PromptOptions };

export interface UseDialogReturn {
  alert: (options: DialogOptions) => Promise<void>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
}

export function useDialog(): UseDialogReturn {
  const context = useContext(DialogContext);
  const isNative = Capacitor.isNativePlatform();

  return useMemo(() => {
    if (!context) {
      throw new Error("useDialog must be used within a DialogProvider");
    }

    if (!isNative) {
      return {
        alert: context.showAlert,
        confirm: context.showConfirm,
        prompt: context.showPrompt,
      };
    }

    return {
      alert: async (options: DialogOptions): Promise<void> => {
        await Dialog.alert({
          title: options.title,
          message: options.message,
        });
      },

      confirm: async (options: ConfirmOptions): Promise<boolean> => {
        const { value } = await Dialog.confirm({
          title: options.title,
          message: options.message,
          okButtonTitle: options.okButtonTitle,
          cancelButtonTitle: options.cancelButtonTitle,
        } as ConfirmOptions);
        return value;
      },

      prompt: async (options: PromptOptions): Promise<string | null> => {
        const { value, cancelled } = await Dialog.prompt({
          title: options.title,
          message: options.message,
          okButtonTitle: options.okButtonTitle,
          cancelButtonTitle: options.cancelButtonTitle,
          inputPlaceholder: options.inputPlaceholder,
          inputText: options.defaultValue,
        } as PromptOptions);

        return cancelled ? null : value;
      },
    };
  }, [isNative, context]);
}
