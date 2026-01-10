import { Toast } from "@capacitor/toast";

export const useToast = async () => {
  await Toast.show({
    text: "Hello!",
  });
};
