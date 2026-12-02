import { QRCodeSVG } from 'qrcode.react'
import { LogoMark } from '@/components/Logo'
import { splitAddress } from '@/lib/address-format'

/** QR code for an address, with the paaco pay mark in the centre and the start and end of the address emphasised. */
export function ReceiveQr({ address }: { address: string }) {
  const { head, middle, tail } = splitAddress(address)
  return (
    <div className="mx-auto w-full max-w-[300px] rounded-3xl bg-surface p-5 text-center">
      <div className="relative mx-auto w-fit rounded-2xl bg-white p-3">
        <QRCodeSVG value={address} size={200} level="H" marginSize={0} bgColor="#ffffff" fgColor="#0b0b0b" title="Your wallet address" />
        <span className="absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white">
          <LogoMark size={34} />
        </span>
      </div>
      <p className="mono mt-4 break-all text-base leading-relaxed" aria-label={`Your address ${address}`}>
        <span className="font-semibold">{head}</span>
        <span className="text-subtle">{middle}</span>
        <span className="font-semibold">{tail}</span>
      </p>
    </div>
  )
}
