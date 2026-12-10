import type { Metadata } from "next";
import { readSession } from "@/lib/auth/session";
import { cartCopy } from "@/lib/cart/copy";
import { loadWalletBalance } from "../dashboard/wallet/balance";
import CartView from "./CartView";
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {locale}=await params;return {title:cartCopy(locale).cart,robots:{index:false,follow:false}};}
async function cartIdentity(){const session=await readSession();return session&&Date.parse(session.session.access_expires_at)>Date.now()+15000?session.user.id:null;}
export default async function CartPage({params}:Props){
  const {locale}=await params;
  const identity=await cartIdentity();
  const walletBalance=identity?await loadWalletBalance():null;
  // Read from the running server so a prebuilt deployment can supply its own public token.
  const runtimeEnv=process.env;
  const token=[
    runtimeEnv.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN,
    runtimeEnv.NEXT_PUBLIC_MAPBOX_TOKEN,
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN,
    process.env.NEXT_PUBLIC_MAPBOX_TOKEN,
  ].map(value=>value?.trim()).find(value=>value&&/^pk\.[\w.-]+$/.test(value));
  const mapboxToken=identity?token:undefined;
  return <CartView walletBalance={walletBalance} key={identity??"guest"} locale={locale} identity={identity} mapboxToken={mapboxToken}/>;
}
