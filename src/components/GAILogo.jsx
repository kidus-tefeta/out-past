import React from 'react'

// The Out Past Focus mark as vector, traced 1:1 from the logo image (clay #d97757 tile,
// white |>_<| face). Drawn as strokes so the eyes stay HOLLOW at every size —
// a downscaled PNG fills the thin gaps shut at small sizes, this never does.
export default function GAILogo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
      <rect x="8" y="8" width="1008" height="1008" rx="162" fill="#d97757" />
      <g fill="none" stroke="#ffffff" strokeWidth="44" strokeLinejoin="miter" strokeLinecap="butt">
        <polyline points="202,415 430,531 202,647" />
        <polyline points="822,415 594,531 822,647" />
      </g>
      <g fill="#ffffff">
        <rect x="154" y="366" width="40" height="277" />
        <rect x="830" y="366" width="40" height="277" />
        <rect x="412" y="664" width="200" height="32" />
      </g>
    </svg>
  )
}
