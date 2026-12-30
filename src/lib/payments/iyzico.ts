import { createHmac } from "node:crypto";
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
 *
 * iyzico v2 istekleri `IYZWSv2` HMAC-SHA256 imzası ister:
 *   signature = base64(hmac_sha256(secretKey, `${apiKey}&${randomKey}&${uri}&${body}`))
 *   Authorization: IYZWSv2 <signature>
 *   x-iyzi-rnd: <randomKey>
 */

const DEFAULT_BASE_URL = "https://sandbox-api.iyzipay.com";
const CLIENT_VERSION = "iyzipay-node-2.0.0";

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

/** Env değerlerini güvenli biçimde okur (baştaki/sondaki boşluklar temizlenir). */
function getConfig(): IyzicoConfig {
  if (typeof window !== "undefined") {
    throw new Error(
      "iyzico istemcisi yalnızca sunucu tarafında kullanılabilir.",
    );
  }
  const apiKey = (process.env.IYZICO_API_KEY ?? "").trim();
  const secretKey = (process.env.IYZICO_SECRET_KEY ?? "").trim();
  // Base URL: boşsa sandbox; varsa tüm sondaki slash'ler temizlenir (çift slash olmasın).
  const baseUrl = (
    (process.env.IYZICO_BASE_URL ?? "").trim() || DEFAULT_BASE_URL
  )
    .replace(/\/+$/, "")
    .replace(/\s+/g, "");
  return { apiKey, secretKey, baseUrl };
}

/** Endpoint uri'sini tek slash ile normalize eder (sorgu parametresi eklenmez). */
function normalizeUri(uri: string): string {
  const trimmed = uri.trim();
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/**
 * iyzico'nun beklediği rastgele anahtar: sadece rakamlardan oluşan,
 * zaman damgası + rastgelelik içeren benzersiz bir string.
 */
function generateRandomKey(): string {
  return `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;
}

/**
 * iyzico alan sınırlarına uygun güvenli kimlik üretir (alfanümerik + tire,
 * maks. uzunluk). Aynı girdi her zaman aynı çıktıyı verir; initialize ve
 * callback doğrulamasında conversationId eşleşmesi korunur.
 */
function toSafeId(value: string, maxLength = 30): string {
  const cleaned = value
    .replace(/[^a-zA-Z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || "id").slice(0, maxLength);
}

/** Telefonu iyzico'nun beklediği +90XXXXXXXXXX biçimine çevirir (opsiyonel alan). */
function toGsmNumber(phone: string): string | undefined {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) {
    return undefined;
  }
  if (digits.startsWith("90") && digits.length >= 12) {
    return `+${digits.slice(0, 12)}`;
  }
  if (digits.startsWith("0") && digits.length >= 11) {
    return `+90${digits.slice(1, 11)}`;
  }
  if (digits.length === 10) {
    return `+90${digits}`;
  }
  return `+90${digits.slice(-10)}`;
}

/** IYZWSv2 imzası: gövde imzalanan JSON string ile birebir aynı olmalı. */
function generateSignature(
  config: IyzicoConfig,
  uri: string,
  randomKey: string,
  bodyString: string,
): string {
  const payload = `${config.apiKey}&${randomKey}&${uri}&${bodyString}`;
  return createHmac("sha256", config.secretKey)
    .update(payload, "utf8")
    .digest("base64");
}

/**
 * iyzico'ya imzalı POST isteği gönderir. Hata durumunda yalnızca
 * `status`, `errorCode`, `errorMessage`, `paymentStatus` ve endpoint bilgisi
 * loglanır; API anahtarı, imza, ödeme token'ı ve gövde asla loglanmaz.
 */
async function iyzicoRequest(
  rawUri: string,
  body: Record<string, unknown>,
  config: IyzicoConfig,
): Promise<IyzicoResponse> {
  const uri = normalizeUri(rawUri);
  const bodyString = JSON.stringify(body);
  const randomKey = generateRandomKey();
  const signature = generateSignature(config, uri, randomKey, bodyString);

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}${uri}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `IYZWSv2 ${signature}`,
        "x-iyzi-rnd": randomKey,
        "x-iyzi-client-version": CLIENT_VERSION,
      },
      body: bodyString,
      cache: "no-store",
    });
  } catch {
    console.error("[iyzico] ağ hatası", { uri });
    throw new Error("iyzico sunucusuna ulaşılamadı.");
  }

  const text = await response.text();
  let data: IyzicoResponse;
  try {
    data = JSON.parse(text) as IyzicoResponse;
  } catch {
    console.error("[iyzico] yanıt ayrıştırılamadı", {
      uri,
      httpStatus: response.status,
    });
    throw new Error(`iyzico yanıtı okunamadı (HTTP ${response.status}).`);
  }

  if (!response.ok || data.status === "failure") {
    console.error("[iyzico] istek başarısız", {
      uri,
      httpStatus: response.status,
      status: data.status,
      errorCode: data.errorCode,
      errorMessage: data.errorMessage,
      conversationId:
        typeof body.conversationId === "string"
          ? body.conversationId
          : undefined,
    });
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

    const gsmNumber = toGsmNumber(params.buyer.phone);

    const body: Record<string, unknown> = {
      locale: "tr",
      conversationId: toSafeId(params.conversationId, 30),
      price: params.totalPrice.toFixed(2),
      paidPrice: params.totalPrice.toFixed(2),
      currency: "TRY",
      basketId: toSafeId(params.orderId, 30),
      paymentGroup: "PRODUCT",
      callbackUrl: params.callbackUrl,
      enabledInstallments: [2, 3, 6, 9],
      buyer: {
        id: toSafeId(params.buyer.id || "guest", 30),
        name: params.buyer.name,
        surname: params.buyer.surname,
        email: params.buyer.email,
        ...(gsmNumber ? { gsmNumber } : {}),
        // iyzico sandbox dokümanlarındaki örnek kimlik numarası (gerçek kişi değil)
        identityNumber: "74300864791",
        registrationAddress: params.buyer.address,
        city: params.buyer.city,
        country: "Turkey",
        ip: params.buyer.ip || "127.0.0.1",
      },
      shippingAddress: address,
      billingAddress: address,
      basketItems: params.items.map((item) => ({
        id: toSafeId(item.id, 64),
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
        conversationId: toSafeId(
          params.conversationId ?? params.orderId ?? "",
          30,
        ),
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

    if (data.status === "success") {
      console.error("[iyzico] ödeme onaylanmadı", {
        uri: "/payment/iyzipos/checkoutform/auth/ecom/detail",
        status: data.status,
        paymentStatus: data.paymentStatus,
        errorCode: data.errorCode,
        errorMessage: data.errorMessage,
        conversationId:
          params.conversationId ?? params.orderId ?? undefined,
      });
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
