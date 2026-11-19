import { createFileRoute } from "@tanstack/react-router";
import OrderWorkspace from "@/orders/OrderWorkspace";

export const Route = createFileRoute("/orders")({
  head:()=>({meta:[
    {title:"Smart Order Label · For Coffee Sipariş Baskısı"},
    {name:"description",content:"Sipariş PDF dosyalarını orijinal barkodları koruyarak 4 veya 8 eşit A4 alanında hazırlayın ve doğrulayın."},
    {property:"og:title",content:"Smart Order Label · A4 Sipariş Baskısı"},
    {property:"og:description",content:"Çoklu sipariş PDF yükleme, barkod kontrolü ve 4’lü/8’li A4 baskısı."},
    {property:"og:type",content:"website"},
    {name:"twitter:card",content:"summary"},
  ]}),
  component:OrderWorkspace,
});