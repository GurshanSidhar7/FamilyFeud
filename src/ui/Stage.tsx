import { motion } from 'motion/react'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const star = 'M0 -26 7 -9 27 -8 12 5 16 25 0 14 -16 25 -12 5 -27 -8 -7 -9Z'
const shield = 'M100 118 Q400 1 700 118 L677 300 Q400 379 123 300Z'
export function Logo() {
  return (
    <motion.svg
      className="logo"
      viewBox="0 0 800 380"
      role="img"
      aria-label="Cousin Showdown"
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', duration: 0.7 }}
    >
      <defs>
        {Object.entries({
          gold: ['#fffdd3', '#ffda42', '#ffb303', '#ff8915'],
          ice: ['white', 'white', '#eaf8ff', '#a6d7ff'],
          blue: ['#3934ad', '#181471', '#141255', '#080d42'],
          rim: ['#fffacc', '#ffad16', '#fb7015', '#ffbe21'],
        }).map(([id, colors]) => (
          <linearGradient key={id} id={id} x1="0" x2="0" y1="0" y2="1">
            {colors.map((color, i) => (
              <stop key={i} offset={[0, 0.43, 0.56, 1][i]} stopColor={color} />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g transform="rotate(-3 400 190)" strokeLinejoin="round">
        <path d={shield} fill="#090723" stroke="#070732" strokeWidth="37" transform="translate(0 9)" />
        <path d={shield} fill="url(#blue)" stroke="url(#rim)" strokeWidth="29" />
        <path d={shield} fill="none" stroke="#5d287a" strokeWidth="21" />
        <path d={shield} fill="none" stroke="#291352" strokeWidth="16" />
        <path
          className="bulbs"
          d={shield}
          fill="none"
          stroke="#fffccd"
          strokeWidth="8"
          strokeDasharray=".1 22"
          strokeLinecap="round"
        />
        {[-1, 1].map((k) => (
          <g key={k} transform={'translate(400 173) scale(' + k + ' 1)'}>
            {[0, 1, 2].map((i) => (
              <path
                key={i}
                d={'M263 ' + (18 + i * 21) + ' l' + (110 - i * 19) + ' -34 -10 21 -97 28Z'}
                fill="url(#gold)"
                stroke="#180d55"
                strokeWidth="4"
              />
            ))}
          </g>
        ))}
        {[-1, 0, 1].map((i) => (
          <g
            key={i}
            transform={
              'translate(' +
              (400 + i * 69) +
              ' ' +
              (i ? 58 : 38) +
              ') rotate(' +
              i * 14 +
              ') scale(' +
              (i ? 0.85 : 1.29) +
              ')'
            }
          >
            <path d={star} fill="#d25808" stroke="#20104d" strokeWidth="7" transform="translate(0 4)" />
            <path d={star} fill="url(#gold)" stroke="#fff09a" strokeWidth="2" />
          </g>
        ))}
        {[
          ['COUSIN', 507, 188, 141],
          ['SHOWDOWN', 703, 290, 115],
        ].map(([word, length, y, size], i) => (
          <g key={word} fontFamily="Bowlby One SC" fontSize={size} textAnchor="middle">
            {[
              [10, '#0c0939', 22],
              [8, i ? '#982416' : '#2437b7', 9],
              [4, i ? '#ff7a00' : '#659afa', 5],
              [0, 'url(#' + (i ? 'gold' : 'ice') + ')', 2],
            ].map(([dy, fill, width], j) => (
              <text
                key={j}
                x="400"
                y={+y + +dy}
                textLength={length}
                lengthAdjust="spacingAndGlyphs"
                fill={String(fill)}
                stroke={j === 3 ? (i ? '#fff488' : '#fff') : String(fill)}
                strokeWidth={width}
              >
                {word}
              </text>
            ))}
          </g>
        ))}
        <path d="M193 309 Q400 320 607 309 Q400 332 193 309" fill="#9a96ff" />
      </g>
    </motion.svg>
  )
}
export function Stage() {
  return (
    <div className="stage" aria-hidden="true">
      <svg viewBox="0 0 1440 900" width="100%" height="100%" preserveAspectRatio="none">
        <defs>
          <linearGradient id="beam" x1=".5" x2=".5" y1="0" y2="1">
            <stop stopColor="#b5deff" stopOpacity=".56" />
            <stop offset="1" stopColor="#4184ff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="lamp">
            <stop stopColor="white" />
            <stop offset=".13" stopColor="#e8ffff" />
            <stop offset=".35" stopColor="#4baaff" stopOpacity=".7" />
            <stop offset="1" stopColor="#404aff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="floor" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#101465" />
            <stop offset="1" stopColor="#020521" />
          </linearGradient>
          <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="11" cy="11" r="2.7" fill="#888bff" opacity=".48" />
          </pattern>
          <filter id="blur">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <radialGradient id="reflect">
            <stop stopColor="#696eff" stopOpacity=".5" />
            <stop offset="1" stopColor="#2123b1" stopOpacity="0" />
          </radialGradient>
        </defs>
        {[false, true].map((flip) => (
          <g key={String(flip)} transform={flip ? 'translate(1440) scale(-1 1)' : ''}>
            <path d="M0 233Q244 340 465 360L470 710H0Z" fill="url(#dots)" opacity=".6" />
            <path
              d="M0 177Q225 290 455 311M0 185Q225 298 455 319"
              fill="none"
              stroke="#5f6cff"
              opacity=".24"
              strokeWidth="3"
            />
            <g className="beams">
              <path
                d="M190 22 L120 730 492 710 215 22Z M301 45 405 664 770 650 323 45Z M99 58 -208 716 111 716 116 58Z"
                fill="url(#beam)"
                filter="url(#blur)"
              />
              <path
                d="M205 28 313 653 456 700 211 29Z M314 41 544 647 663 598 323 42Z"
                fill="url(#beam)"
                opacity=".65"
              />
            </g>
            {[
              [109, 57],
              [204, 24],
              [312, 42],
            ].map(([x, y]) => (
              <g key={x}>
                <ellipse cx={x} cy={y} rx="96" ry="91" fill="url(#lamp)" />
                <ellipse cx={x} cy={y} rx="58" ry="2" fill="white" opacity=".55" />
              </g>
            ))}
            {range(30).map((i) => (
              <circle
                key={i}
                cx={i * 24}
                cy={537 + 117 * Math.sin(i / 20)}
                r={5}
                fill="#bcdbff"
                className="white-light"
              />
            ))}
          </g>
        ))}
        <path d="M-10 575Q720 800 1450 575V910H-10Z" fill="url(#floor)" />
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            d={'M-10 ' + (572 + i * 16) + ' Q720 ' + (798 + i * 15) + ' 1450 ' + (572 + i * 16)}
            fill="none"
            stroke={['#899fff', '#2427a2', '#6a48e6', '#a67fff'][i]}
            strokeWidth={i === 3 ? 3 : 6}
            className="blue-light"
          />
        ))}
        {range(19).map((i) => (
          <path
            key={i}
            d={'M' + i * 81 + ' 693 L' + (i * 220 - 1260) + ' 900'}
            stroke="#3338bf"
            strokeWidth="2"
            opacity=".27"
          />
        ))}
        <ellipse cx="720" cy="773" rx="920" ry="100" fill="url(#reflect)" />
        <ellipse cx="720" cy="893" rx="664" ry="147" fill="#080b36" stroke="#3337b9" strokeWidth="16" />
        <ellipse
          cx="720"
          cy="894"
          rx="666"
          ry="147"
          fill="url(#reflect)"
          stroke="#787dff"
          strokeWidth="3"
          className="blue-light"
        />
        <ellipse
          cx="720"
          cy="898"
          rx="625"
          ry="136"
          fill="#04072b"
          stroke="#313596"
          strokeWidth="2"
          opacity=".75"
        />
      </svg>
      <div className="particles">
        {range(61).map((i) => (
          <i
            key={i}
            style={{
              left: ((i * 93.37) % 100) + '%',
              top: ((i * 13.77) % 80) + '%',
              animationDelay: -i * 0.45 + 's',
              scale: 0.4 + (i % 4) * 0.27,
            }}
          />
        ))}
      </div>
    </div>
  )
}
export function Confetti() {
  return (
    <div className="confetti">
      {range(64).map((i) => (
        <i
          key={i}
          style={{
            left: ((i * 17) % 100) + '%',
            animationDelay: ((i * 17) % 43) / 14 + 's',
            background: ['gold', 'white', '#f795ec', '#2be5ff'][i % 4],
          }}
        />
      ))}
    </div>
  )
}
