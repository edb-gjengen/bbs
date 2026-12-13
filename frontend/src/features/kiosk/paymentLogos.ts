// The official Vipps logo, if one has been put in src/assets/payment (see its README); none is bundled by default
const found = import.meta.glob<string>("../../assets/payment/vipps.{svg,png}", {
  eager: true,
  query: "?url",
  import: "default",
});

export const vippsLogo: string | undefined = Object.values(found)[0];
