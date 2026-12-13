import { createHash } from 'node:crypto'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { Batch } from '@/lib/subbies'

export const digestAgreement = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

export async function signedAgreement(source: Uint8Array, hash: string, business: NonNullable<Batch['business']>,
  signature: NonNullable<Batch['signature']>, signedAt: string) {
  if (digestAgreement(source) !== hash) throw new Error('Agreement changed')
  const png = Buffer.from(signature.png.split(',')[1], 'base64')
  if (png.length < 32 || png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
      png.readUInt32BE(16) !== 600 || png.readUInt32BE(20) !== 200) throw new Error('Invalid signature')
  const pdf = await PDFDocument.load(source)
  const originalPages = pdf.getPageCount()
  if (!originalPages) throw new Error('Empty agreement')
  const ink = await pdf.embedPng(png)
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const page = pdf.addPage([595, 842])
  const navy = rgb(.08, .14, .26)
  const line = (text: string, y: number, size = 11, heavy = false) => {
    const face = heavy ? bold : font
    const value = text.replace(/[\r\n\t]/g, ' ')
    const fit = Math.min(size, 500 / Math.max(1, face.widthOfTextAtSize(value, 1)))
    page.drawText(value, { x: 46, y, font: face, size: fit, color: navy })
  }
  line('ECR    /    IMS-F-05', 779, 12, true)
  line('Subcontractor agreement', 724, 25, true)
  page.drawRectangle({ x: 46, y: 700, width: 503, height: 2, color: rgb(.85, .61, .16) })
  line('Signed on behalf of', 654, 10, true)
  line(business.name, 631, 15)
  line('ABN ' + business.abn, 608)
  line('Authorised representative', 563, 10, true)
  line(signature.signer, 542, 14)
  line(signature.position, 522)
  line('I have read and agree to IMS-F-05 and am authorised to sign for this business.', 472)
  page.drawImage(ink, { x: 46, y: 321, width: 345, height: 115 })
  line('Signed ' + new Date(signedAt).toLocaleString('en-AU', { timeZone: 'Australia/Brisbane' }) + ' (Brisbane)', 293)
  line('Original agreement', 183, 10, true)
  line('IMS-F-05   /   ' + originalPages + ' pages   /   SHA-256', 163)
  line(hash, 143, 9)
  return pdf.save()
}
