import styles from './OwlDelivery.module.css'

export default function OwlDelivery() {
  return (
    <div aria-hidden="true" className={styles.sky}>
      <div className={styles.approach}>
        <div className={styles.departure}>
          <svg viewBox="0 0 400 300" fill="none" stroke="#56392f" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
            <defs>
              <linearGradient id="owl-feathers" x2="0.35" y2="1">
                <stop stopColor="#f8e6d0" />
                <stop offset=".45" stopColor="#d99b60" />
                <stop offset=".72" stopColor="#fff5df" />
                <stop offset="1" stopColor="#c1b2b4" />
              </linearGradient>
              <radialGradient id="owl-down" cx=".35" cy=".35" r=".75">
                <stop stopColor="#fffdf3" />
                <stop offset=".62" stopColor="#f6e8d5" />
                <stop offset="1" stopColor="#a6979c" />
              </radialGradient>
              <linearGradient id="owl-crown" x2=".28" y2="1">
                <stop stopColor="#ebbf82" />
                <stop offset=".68" stopColor="#b86e42" />
                <stop offset="1" stopColor="#724035" />
              </linearGradient>
              <g id="owl-wing" fill="url(#owl-feathers)">
                <path d="M206 143Q240 105 273 71Q325 22 383 19Q386 25 358 41Q390 28 394 35Q395 41 362 61Q390 50 391 59Q390 66 356 85Q382 77 380 87Q378 94 342 111Q365 107 361 118Q349 129 326 134Q339 137 324 146Q312 152 298 151Q302 159 280 162Q280 168 260 169L220 181Z" />
                <g stroke="#806056" strokeWidth="1.3">
                  <path d="M358 41Q330 51 295 82M362 61Q330 75 304 96M356 85L301 111M342 111L291 127M326 134L280 141M298 151L265 152M280 162L254 160" />
                  <path stroke="#fff9e9" strokeWidth="3" d="M368 30L329 53M373 48L332 71M369 71L334 88M356 98L322 111M330 121L309 128" />
                  <path opacity=".6" strokeWidth="3" d="M346 29l8 9m-3 9 10 10m-9 10 8 11m-16 13 5 11m-22 15 3 9" />
                </g>
                <path fill="url(#owl-crown)" d="M210 133Q239 95 284 61Q319 34 347 30Q311 48 303 73L290 76L296 82L280 87L284 95L269 99L274 106L258 108L264 115L244 122L248 132L219 148Z" />
                <path fill="url(#owl-down)" stroke="#ae805b" d="M214 135Q263 109 286 82Q306 69 321 68L298 87Q321 77 312 88L293 103Q311 100 302 110L281 121Q296 122 287 130L264 139Q277 144 262 149L227 164Z" />
                <path stroke="#ae8d7b" d="M296 86l-21 17m18 0-23 13m11 5-23 9m6 9-17 3" />
                <g fill="#fff1d2" stroke="none">
                  <circle cx="293" cy="63" r="2.3" /><circle cx="276" cy="79" r="2" /><circle cx="268" cy="92" r="2" /><circle cx="247" cy="107" r="2.5" /><circle cx="258" cy="106" r="1.4" />
                </g>
              </g>
            </defs>
            <g transform="translate(400 0) scale(-1 1)">
              <g className={styles.wing}><use href="#owl-wing" /></g>
            </g>
            <g className={styles.wing}><use href="#owl-wing" /></g>
            <path fill="url(#owl-down)" d="M217 172L279 201L271 206L274 209L256 212L253 217L233 216L226 220L201 196Z" />
            <path d="M237 187L271 206M226 186L256 212M220 190L233 216" stroke="#987d71" />
            <path fill="url(#owl-down)" d="M163 144Q167 110 214 121Q255 129 239 174L242 183L233 180Q226 199 221 198L216 215L203 211L199 201L190 211L180 209L181 196Q156 179 163 144Z" />
            <path stroke="#996947" strokeWidth="3" strokeDasharray="1 9" d="M219 154Q226 168 215 186M208 169L204 187M178 174L191 190" />
            <g className={styles.face}>
              <path fill="url(#owl-crown)" d="M142 129Q140 92 184 90Q227 91 225 128Q222 160 185 173Q145 166 142 129Z" />
              <path fill="url(#owl-down)" d="M181 122C136 83 134 152 184 170C230 153 232 84 181 122Z" />
              <path d="M179 117Q158 101 148 115M185 116Q208 99 219 114" stroke="#fff0ce" strokeWidth="2.7" />
              <path fill="#261b24" d="M158 129Q171 127 171 140Q161 143 158 129ZM205 127Q190 127 191 140Q202 142 205 127Z" />
              <path d="M165 132l1 1m31-2 1 1" stroke="#fff" strokeWidth="2.5" />
              <path fill="#9c6644" d="M178 148L182 142L186 148L182 158Z" />
              <path d="M174 139L178 150M189 139L186 150" stroke="#b09a8e" />
            </g>
            <path d="M186 207l3 13m22-10 2 10" stroke="#af794f" strokeWidth="5" />
          </svg>
        </div>
        <svg className={styles.letter} viewBox="0 0 400 300" fill="none" stroke="#905a38" strokeWidth="1.6" strokeLinejoin="round">
          <rect x="159" y="218" width="82" height="51" rx="4" fill="#f3d9a1" />
          <path d="M160 266L200 235L240 266" fill="#ffebbc" />
          <path d="M159 221L200 248L241 221Q240 218 237 218H163Q159 218 159 221Z" fill="#fff0c8" />
          <circle cx="200" cy="245" r="10" fill="#932842" stroke="#6b2035" />
          <path d="M200 238L202 243L207 245L202 247L200 252L198 247L193 245L198 243Z" fill="#ffda91" stroke="none" />
        </svg>
        <div className={styles.departure}>
          <svg viewBox="0 0 400 300" fill="none" stroke="#56392f" strokeWidth="3" strokeLinecap="round">
            <path d="M184 222q0-12 6-2l3 3m14-1q2-12 6-2l4 3" />
          </svg>
        </div>
      </div>
    </div>
  )
}
