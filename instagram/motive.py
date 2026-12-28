"""Zeichnungen als SVG-Schnipsel, Koordinaten auf 1080 x 1440. T = Tinte."""
T = '#2b1519'; LILA = '#5b479c'; OCKER = '#c07c34'; MOOS = '#8f9a55'; HAUT = '#eec3a2'; WEIN = '#8a3345'; CREME = '#fbf6e4'
L = f'stroke="{T}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"'
D = f'stroke="{T}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"'

def horn(x, y, s=1, spiegel=1):
    return (f'<g transform="translate({x} {y}) scale({s*spiegel} {s})">'
            f'<path d="M0 0c22-30 34-44 62-52 18-34 46-60 74-50 22 10 10 44-18 60 34-6 54 16 40 40-14 24-52 20-74 12-18 26-52 34-84 22z" fill="{OCKER}" {L}/>'
            f'<path d="M62-52c10 8 16 18 16 32M118-42c-12 2-20 8-26 16" {D}/></g>')

def kopf(x, y, s=1, mund='M-52 62q50 44 104 0', brauen='M-92-34q34-26 66-8M30-42q34-18 64 8', kappe=LILA, bart=True, extra=''):
    b = f'<path d="M-140 20c-6 150 60 214 140 214s146-64 140-214c-20 34-44 40-70 22-40-16-100-16-140 0-26 18-50 12-70-22z" fill="{T}" {L}/>' if bart else ''
    return (f'<g transform="translate({x} {y}) scale({s})">{horn(120,-120)}{horn(-120,-120,1,-1)}'
            f'<path d="M-140-20c0-110 60-150 140-150s140 40 140 150v60c0 110-60 170-140 170S-140 150-140 40z" fill="{HAUT}" {L}/>{b}'
            f'<path d="{mund}" stroke="{HAUT if bart else T}" stroke-width="12" stroke-linecap="round" fill="none"/>'
            f'<path d="M-168 90c-26-210 40-300 168-300s194 90 168 300c-26 6-40-10-42-40-4-104-44-142-126-142S-122-54-126 50c-2 30-16 46-42 40z" fill="{MOOS}" {L}/>'
            f'<path d="M-128-120c30-62 74-90 128-90s98 28 128 90c-76-40-180-40-256 0z" fill="{kappe}" {L}/>'
            f'<circle cx="-54" cy="0" r="12" fill="{T}"/><circle cx="58" cy="-4" r="12" fill="{T}"/><path d="M2 0q-22 34 6 36" {D}/>'
            f'<path d="{brauen}" {D}/>{extra}</g>')

MOTIVE = {
 'daniel': kopf(540, 900, 1.75, 'M-40 58q46 54 92-6'),
 'fisch': f'''<path d="M196 150V600q0 96-74 96-60-4-62-70l-34 30" stroke="{T}" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="M270 740c60-160 200-220 350-190 120 24 180 90 220 140 40-60 90-100 130-90-20 60-24 180 6 260-50 6-104-40-136-90-60 80-160 140-280 130-140-10-240-70-290-160z" fill="{LILA}" {L}/>
   <path d="M520 560c30-80 110-120 190-96-10 50-20 90-36 116z" fill="{OCKER}" {L}/><path d="M450 600c50 80 40 190-14 270" {D}/><circle cx="376" cy="700" r="38" fill="{CREME}" {L}/><circle cx="360" cy="704" r="14" fill="{T}"/>
   <path d="M284 772q44 22 84-6M540 660q40 24 70 0M630 740q40 24 70 0M530 790q40 24 70 0M740 690q30 20 56 0" {D}/>''',
 'maske': f'''<g transform="translate(0 -190)"><path d="M250 460c180-70 400-70 580 0 20 240-60 520-290 580-230-60-310-340-290-580z" fill="{OCKER}" {L}/>
   <path d="M330 620q80-80 160 4-80 60-160-4zM590 624q80-84 160-4-80 64-160 4z" fill="{T}" {L}/><path d="M540 640q-40 110 14 124" {D}/>
   <path d="M400 840q140 120 280 0-140 40-280 0z" fill="{WEIN}" {L}/><path d="M330 550q70-50 140-16M610 534q70-34 140 16M300 720q30 30 70 30M710 750q40 0 70-30" {D}/>
   <path d="M250 480C150 470 110 560 60 540M830 480c100-10 130 80 190 50" stroke="{MOOS}" stroke-width="26" fill="none" stroke-linecap="round"/></g>''',
 'runde': kopf(270, 640, .74, 'M-46 74h96', 'M-96-46l66 24M30-22l66-26', WEIN) + kopf(810, 640, .74, 'M-46 88q50-46 100 0', 'M-92-24l60-26M32-50l60 26', OCKER, False)
   + kopf(540, 760, .92, 'M-40 60q46 60 92 0z'),
 'tueren': ''.join(f'<g transform="translate({x} {y}) rotate({r})"><path d="M0 300V90Q0 0 90 0t90 90v210z" fill="{c}" {L}/><circle cx="144" cy="170" r="12" fill="{T}"/><path d="M34 270V100q0-60 56-62" {D}/></g>'
   for x, y, r, c in [(130, 470, -5, LILA), (350, 440, 2, OCKER), (570, 450, -2, MOOS), (780, 470, 5, WEIN)])
   + f'<g transform="translate(540 870)"><circle r="54" fill="{CREME}" {L}/><path d="M-60 150q10-90 60-94 50 4 60 94z" fill="{CREME}" {L}/><circle cx="-16" cy="-8" r="7" fill="{T}"/><circle cx="20" cy="-10" r="7" fill="{T}"/><path d="M-10 18q12-10 24 0" {D}/></g>',
 'bauer': f'''<g transform="translate(560 720) rotate(-78)"><path d="M-170 330q-10-70 60-84 60-90 50-230-60-10-40-60h200q20 50-40 60-10 140 50 230 70 14 60 84z" fill="{CREME}" {L}/><circle cx="0" cy="-160" r="124" fill="{CREME}" {L}/>
   <path d="M-120 262q120 40 240 0M-70-30h140" {D}/><path d="M-20-196v-44M-20-116v44" {D}/><path d="M48-200q40 40 0 80" {D}/></g>
   <path d="M210 470q50-14 80 4l-70 70q50-10 84 2M330 340q40-12 62 4l-54 56q40-8 66 2" {D}/>
   <path d="M130 900q400 70 820-10" stroke="{WEIN}" stroke-width="34" fill="none" stroke-linecap="round"/>''',
 'otter': f'''<path d="M130 800c40-110 200-150 420-140 190 10 300 70 370 130 50 20 90 60 110 120-60 10-130-10-180-40-150 60-480 80-620 20-60-20-90-50-100-90z" fill="#7d5236" {L}/>
   <path d="M350 730c130-30 300-10 390 50-110 60-290 70-390 20z" fill="#e0bf98" {L}/><path d="M118 690q-40 6-34 40 14 22 44 8M392 660q38-14 48 18-2 28-34 30" fill="#7d5236" {L}/>
   <path d="M110 740c-6-110 70-160 150-160s156 40 150 150c0 90-70 130-150 130s-150-40-150-120z" fill="#7d5236" {L}/><path d="M140 772c10-60 70-66 120-40 50-26 112-20 120 36 0 56-60 82-120 82s-116-26-120-78z" fill="#e0bf98" {L}/>
   <path d="M222 716q40-24 80 0-8 40-40 40t-40-40z" fill="{T}" {L}/><circle cx="176" cy="676" r="12" fill="{T}"/><circle cx="346" cy="672" r="12" fill="{T}"/>
   <path d="M262 758v26q-24 26-52 6M262 784q26 26 54 4M150 780l-76-14M150 804l-74 12M372 776l70-18M372 800l72 6" {D}/>
   <path d="M470 750q30-80 90-60M660 770q-10-80-84-76" {D}/><g transform="translate(570 636) rotate(8)"><path d="M-56-90h112V60H-56z" fill="{CREME}" {L}/><path d="M-20-30q20-40 40 0-4 24-20 24v14M0 32v2" {D}/></g>
   <path d="M90 950q70-40 140 0t140 0 140 0 140 0 140 0 140 0" stroke="{LILA}" stroke-width="26" fill="none" stroke-linecap="round"/>''',
 'handy': f'''<g transform="translate(540 700) rotate(7)"><rect x="-170" y="-300" width="340" height="600" rx="50" fill="{T}" {L}/><rect x="-138" y="-250" width="276" height="490" rx="16" fill="{CREME}"/>
   <path d="M-90-60l50 40M-90-20l50-40M44-60l50 40M44-20l50-40" {D}/><path d="M-50 90q50-50 104 0" {D}/><path d="M-10 90q0 60 26 60t26-54" fill="{WEIN}" {L}/></g>
   <path d="M330 560q-120-10-150 80M750 860q120 20 150-80" {D}/><path d="M160 700q20-60 20-60t60 20M920 720q-20 60-20 60t-60-20" {D}/>''',
}
