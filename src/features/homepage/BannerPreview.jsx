import { useState } from 'react'
import { heroDisplaySize, linkLabel } from './bannerSpec.js'
import ImageFrame from '../../components/ui/ImageFrame.jsx'
import { fitCaption } from '../../utils/imageSpecs.js'
import { inputStyle } from './homepageUi.jsx'

/** Same fixed frames and whole-image fallback as the customer carousel. */
function Frame({ frame, image, dims, phoneArt, phone, width }) {
  const [broken, setBroken] = useState(false)
  const [measured, setMeasured] = useState(null)
  const known = measured || (dims?.width && dims?.height ? dims : null)
  const size = known ? heroDisplaySize(frame.width, known.width, known.height, phone ? 2 : 3) : null
  return (
    <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div
        style={{
          width: '100%', maxWidth: width, borderRadius: 8, overflow: 'hidden', lineHeight: 0,
          background: 'var(--neutral-100)', boxShadow: '0 0 0 1px var(--border-subtle)',
          aspectRatio: phone ? '2 / 1' : '3 / 1', position: 'relative',
        }}
      >
        {image && !broken && (
          <img
            src={image}
            alt={`${frame.label} banner preview`}
            onError={() => setBroken(true)}
            onLoad={(e) => {
              const { naturalWidth: w, naturalHeight: h } = e.currentTarget
              if (w > 0 && h > 0) setMeasured({ width: w, height: h })
            }}
            style={{ position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
          />
        )}
      </div>
      <figcaption style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.4 }}>
        <strong style={{ color: 'var(--text-heading)' }}>{frame.label}</strong> ({frame.viewport}px screen)
        {size ? ` · shows ${size.width}×${size.height}px` : ''}
        {image && !broken ? ` · whole ${phoneArt ? 'phone' : 'desktop'} image` : ''}
        {size && image && !broken ? `, ${size.scale >= 1 ? 'enlarged' : 'scaled'} to ${Math.round(size.scale * 100)}%` : ''}
        {known && Math.abs(known.width / known.height - (phone ? 2 : 3)) > 0.01
          ? ' · existing artwork fits whole with plain space; replace it to fill this frame' : ''}
        {broken ? ' · this image could not be loaded' : ''}
        {size && size.scale > 1.05 ? ' — upload a larger image to stay sharp here' : ''}
      </figcaption>
    </figure>
  )
}

/**
 * The Featured promotions card on Explore (customer Promotions.jsx): a 2:1
 * picture — the phone image when there is one (it is exactly 2:1), else the
 * desktop image shown WHOLE on a blurred copy of itself — above the title.
 */
function PromoCardFrame({ form }) {
  const image = form.imageMobile || form.image
  const dims = form.imageMobile
    ? (form.imageMobileWidth ? { width: form.imageMobileWidth, height: form.imageMobileHeight } : null)
    : (form.imageWidth ? { width: form.imageWidth, height: form.imageHeight } : null)
  return (
    <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ width: 300, maxWidth: '100%', border: '1px solid var(--border-subtle)', borderRadius: 14, overflow: 'hidden', background: 'var(--surface-card)' }}>
        <ImageFrame kind="promo" src={image} alt="" radius={0} style={{ background: 'var(--navy-800)' }} />
        <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-heading)', overflowWrap: 'anywhere' }}>{form.title || 'Banner title'}</span>
          {form.text && <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{form.text}</span>}
        </div>
      </div>
      <figcaption style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.4 }}>
        <strong style={{ color: 'var(--text-heading)' }}>Featured promotions card</strong> · 2:1 picture
        {image ? ` · uses the ${form.imageMobile ? 'phone' : 'desktop'} image` : ''}
        {dims ? ` · ${fitCaption('promo', dims.width, dims.height)}` : ''}
      </figcaption>
    </figure>
  )
}

/**
 * How the banner will look on each screen size, before it is published —
 * the same rules the customer site draws (see Frame), plus where a tap goes.
 */
export default function BannerPreview({ spec, form }) {
  const [phoneViewport, setPhoneViewport] = useState(390)
  const [desktopViewport, setDesktopViewport] = useState(1440)
  const frames = spec?.frames || []
  if (!frames.length) return null
  const desktopDims = form.imageWidth ? { width: form.imageWidth, height: form.imageHeight } : null
  const mobileDims = form.imageMobileWidth ? { width: form.imageMobileWidth, height: form.imageMobileHeight } : null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {!form.image && <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>Upload the banner image to see it on each screen size.</div>}
      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-heading)' }}>Tap: {linkLabel(form.ctaUrl)}</div>
      {[true, false].map((phone) => {
        const choices = frames.filter((frame) => (frame.viewport <= (spec.mobileMaxWidth || 640)) === phone)
          .sort((a, b) => a.viewport - b.viewport)
        const selected = phone ? phoneViewport : desktopViewport
        const frame = choices.find((choice) => choice.viewport === selected) || choices[0]
        if (!frame) return null
        const phoneArt = phone && Boolean(form.imageMobile)
        return (
          <section key={phone ? 'mobile' : 'desktop'} style={{ display: 'grid', gap: 10 }}>
            <label style={{ display: 'grid', gap: 6, fontSize: 14, fontWeight: 700, color: 'var(--text-heading)' }}>
              {phone ? 'Mobile preview' : 'Tablet / desktop preview'}
              <select aria-label={phone ? 'Mobile preview width' : 'Tablet / desktop preview width'}
                style={inputStyle} value={frame.viewport}
                onChange={(e) => (phone ? setPhoneViewport : setDesktopViewport)(Number(e.target.value))}>
                {choices.map((choice) => <option key={choice.viewport} value={choice.viewport}>{choice.label} · {choice.viewport}px screen</option>)}
              </select>
            </label>
          <Frame
            key={`${frame.viewport}|${phoneArt ? form.imageMobile : form.image}`}
            frame={frame}
            image={phoneArt ? form.imageMobile : form.image}
            dims={phoneArt ? mobileDims : desktopDims}
            phoneArt={phoneArt}
            phone={phone}
            width={phone ? 280 : Math.min(480, frame.width / 3.2)}
          />
          </section>
        )
      })}
      {form.featuredPromotion && <PromoCardFrame form={form} />}
    </div>
  )
}
