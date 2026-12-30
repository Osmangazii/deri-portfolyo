import { randomUUID } from "node:crypto";
import type {
  CreateCheckoutParams,
  CreateCheckoutResult,
  PaymentProvider,
  VerifyPaymentParams,
  VerifyPaymentResult,
} from "@/lib/payments/types";

/**
 * iyzico Checkout Form (3D Secure) sağlayıcısı.
 * Gerekli ortam değişkenleri: IYZICO_API_KEY, IYZICO_SECRET_KEY, IYZICO_BASE_URL.
 * Hiçbir anahtar koda gömülü değildir; yalnızca process.env'den okunur.
 */

const DEFAULT_BASE_URL = "https://sandbox-api.iyzipay.com";

type IyzicoConfig = {
  apiKey: string;
  secretKey: string;
  baseUrl: string;
};

type IyzicoResponse = {
  status?: string;
  errorMessage?: string;
  errorCode?: string;
  token?: string;
  paymentPageUrl?: string;
  paymentStatus?: string;
  paymentId?: string | number;
  conversationId?: string;
  [key: string]: unknown;
};

function getConfig(): IyzicoConfig {
  if (typeof window !== "undefined") {
    throw new Error("iyzico istemcisi yalnızca sunucu tarafında kullanılabilir.");
  }
  const apiKey = process.env.IYZICO_API_KEY?.trim() ?? "";
  const secretKey = process.env.IYZICO_SECRET_KEY?.trim() ?? "";
  const baseUrl = (
    process.env.IYZICO_BASE_URL?.trim() || DEFAULT_BASE_URL
  ).replace(/\/+$/, "");
  return { apiKey, secretKey, baseUrl };
}

async function iyzicoRequest(
  path: string,
  body: Record<string, unknown>,
  config: IyzicoConfig,
): Promise<IyzicoResponse> {
  const authorization = Buffer.from(
    `${config.apiKey}:${config.secretKey}`,
  ).toString("base64");

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${authorization}`,
        "x-iyzi-rnd": randomUUID(),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new Error("iyzico sunucusuna ulaşılamadı.");
  }

  const text = await response.text();
  let data: IyzicoResponse;
  try {
    data = JSON.parse(text) as IyzicoResponse;
  } catch {
    throw new Error(
      `iyzico yanıtı okunamadı (HTTP ${response.status}).`,
    );
  }

  if (!response.ok && data.status !== "failure") {
    throw new Error(
      data.errorMessage || `iyzico isteği başarısız (HTTP ${response.status}).`,
    );
  }

  return data;
}

export const iyzicoProvider: PaymentProvider = {
  id: "iyzico",
  label: "iyzico",

  isConfigured(): boolean {
    const config = getConfig();
    return Boolean(config.apiKey && config.secretKey && config.baseUrl);
  },

  async createCheckout(
    params: CreateCheckoutParams,
  ): Promise<CreateCheckoutResult> {
    const config = getConfig();
    if (!config.apiKey || !config.secretKey) {
      throw new Error(
        "iyzico yapılandırılmamış: IYZICO_API_KEY ve IYZICO_SECRET_KEY gerekli.",
      );
    }

    const address = {
      contactName: `${params.buyer.name} ${params.buyer.surname}`.trim(),
      city: params.buyer.city,
      country: "Turkey",
      address: params.buyer.address,
    };

    const body: Record<string, unknown> = {
      locale: "tr",
      conversationId: params.conversationId,
      price: params.totalPrice.toFixed(2),
      paidPrice: params.totalPrice.toFixed(2),
      currency: "TRY",
      basketId: params.orderId,
      paymentGroup: "PRODUCT",
      callbackUrl: params.callbackUrl,
      enabledInstallments: [1, 2, 3, 6, 9],
      buyer: {
        id: params.buyer.id || "guest",
        name: params.buyer.name,
        surname: params.buyer.surname,
        email: params.buyer.email,
        identityNumber: "11111111111",
        registrationAddress: params.buyer.address,
        city: params.buyer.city,
        country: "Turkey",
        ip: params.buyer.ip || "127.0.0.1",
      },
      shippingAddress: address,
      billingAddress: address,
      basketItems: params.items.map((item) => ({
        id: item.id,
        name: item.name,
        category1: item.category,
        itemType: "PHYSICAL",
        price: (item.price * item.quantity).toFixed(2),
      })),
    };

    const data = await iyzicoRequest(
      "/payment/iyzipos/checkoutform/initialize/auth/ecom",
      body,
      config,
    );

    if (data.status !== "success" || !data.paymentPageUrl) {
      throw new Error(
        data.errorMessage || "iyzico ödeme oturumu başlatılamadı.",
      );
    }

    return {
      paymentPageUrl: data.paymentPageUrl,
      token: data.token,
    };
  },

  async verifyPayment(
    params: VerifyPaymentParams,
  ): Promise<VerifyPaymentResult> {
    const config = getConfig();
    if (!config.apiKey || !config.secretKey) {
      throw new Error(
        "iyzico yapılandırılmamış: IYZICO_API_KEY ve IYZICO_SECRET_KEY gerekli.",
      );
    }

    const data = await iyzicoRequest(
      "/payment/iyzipos/checkoutform/auth/ecom/detail",
      {
        locale: "tr",
        conversationId: params.conversationId ?? "",
        token: params.token,
      },
      config,
    );

    const paymentStatus = String(data.paymentStatus ?? "").toUpperCase();
    if (data.status === "success" && paymentStatus === "SUCCESS") {
      return {
        status: "paid",
        paymentId:
          data.paymentId !== undefined ? String(data.paymentId) : undefined,
        raw: data,
      };
    }

    return {
      status: "failed",
      failureReason:
        data.errorMessage ||
        `iyzico ödeme durumu: ${paymentStatus || "bilinmiyor"}`,
      raw: data,
    };
  },
};
