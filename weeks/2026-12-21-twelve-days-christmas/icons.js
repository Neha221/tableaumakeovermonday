// Twelve gift pictures, drawn by hand for this week. Each is SVG markup in a
// 24 x 24 box centred on 0,0 (x and y from -12 to 12), filled with currentColor.
// Cut-outs (eyes, gaps) use the class "cut", which the page fills with the bauble colour.
window.GIFT_ICONS = [
  // 1 partridge in a pear tree: a pear with a leaf, a small bird perched on top
  `<path d="M1 -3c3 2 6 5 6 9a7 7 0 0 1 -14 0c0 -4 3 -7 6 -9c0 -2 -0.5 -3 1 -3z"/>
   <path d="M0.5 -6l0.8 -2.4" stroke="currentColor" stroke-width="1.4" fill="none"/>
   <path d="M1.6 -8c2 -2 4.5 -1.8 5.5 -0.6c-1.8 1.2 -3.8 1.4 -5.5 0.6z"/>
   <path d="M-5 -6.5c0 -2.2 1.6 -3.6 3.4 -3.6c1.2 0 2 0.6 2.4 1.4l1.8 0.4l-1.8 0.7c-0.2 1.5 -1.5 2.7 -3.2 3c-1 0.2 -2.3 0 -3.6 -0.8l-2.4 0.4z"/>
   <circle class="cut" cx="-0.6" cy="-8.6" r="0.55"/>`,
  // 2 turtle dove: plump dove with folded wing, olive-leaf sprig
  `<path d="M-10 2c3 -1 5 -1 7 -2c0 -4 2 -7 6 -7c2.2 0 3.6 1.3 4 3l3.2 1l-3.2 1c0 3 -1 5 -3 7c-3 3 -8 3.5 -11 1l-5 2.5c1.5 -2.5 2.5 -4.5 2 -6.5z"/>
   <path class="cut" d="M-5 1.5c3 0.5 6 -0.5 7.5 -3c-0.5 3 -3 5.5 -7.5 3z"/>
   <circle class="cut" cx="4.6" cy="-4.2" r="0.8"/>`,
  // 3 French hen: hen with comb and wattle
  `<path d="M-9 -6c2 3 3 6 6 7c1 -3 1.5 -6 4 -8c1 -2.5 3.5 -3.5 5.5 -2.2l2.6 1.4l-2.4 0.8c0.6 2 0.4 4 -0.6 5.5c1 3 -0.5 6.5 -4 8c-4.5 2 -10 0.5 -12.5 -3c-1.5 -2.5 -1.5 -6 1.4 -9.5z"/>
   <path d="M2.6 -9.4c0.4 -1.6 1.6 -2 2.2 -1c0.6 -1.2 2 -1 2 0.4c0.8 -0.2 1.2 0.8 0.6 1.4z"/>
   <path d="M7.6 -5.6c0.8 0.8 0.8 2 -0.2 2.2c-0.8 -0.4 -0.8 -1.4 0.2 -2.2z"/>
   <circle class="cut" cx="5.2" cy="-6.6" r="0.7"/>
   <path d="M-2 9.5v2.5M1 9.5v2.5" stroke="currentColor" stroke-width="1.2"/>`,
  // 4 calling bird: bird singing with an open beak and sound arcs
  `<path d="M-11 6c2 -1 4 -2 5 -3.5c0 -4 3 -7 6.5 -7c2 0 3.5 1 4 2.6l2.8 -1.2l-2.2 2.4l2.4 1l-3 0.2c-0.6 3 -2.4 5.6 -5.5 6.6c-2.6 0.8 -5.4 0.4 -7 -0.6z"/>
   <circle class="cut" cx="1.6" cy="-2" r="0.75"/>
   <path d="M8.6 -6.4a5 5 0 0 1 0 5.6M10.8 -8.4a8 8 0 0 1 0 9.6" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/>
   <path d="M-3 7.5v3M0 7.2v3.2" stroke="currentColor" stroke-width="1.1"/>`,
  // 5 golden ring: a band with a cut gem
  `<path fill-rule="evenodd" d="M0 -3.5a8 8 0 1 1 0 16a8 8 0 1 1 0 -16zM0 -0.5a5 5 0 1 0 0 10a5 5 0 1 0 0 -10z"/>
   <path d="M-3.6 -7.6h7.2l2 2.6l-5.6 4.4l-5.6 -4.4z"/>
   <path class="cut" d="M-1.6 -6.6h3.2l-1.6 3.4z"/>`,
  // 6 goose a-laying: goose with long neck beside an egg
  `<path d="M-1 -10c2 0 3 1.2 3 2.6l2.4 0.8l-2.4 0.8c-0.4 1.6 -1.4 3 -1.6 5c2.5 -0.5 5 0.5 6 2.5c1 2.5 -0.5 5.5 -4 6.5c-4 1 -9 0 -11 -3l-2.8 -1.6l3.2 -0.2c1 -2.2 3 -3.4 5 -3.6c0 -3 -0.8 -5.4 -0.8 -7.4c0 -1.4 1.4 -2.4 3 -2.4z"/>
   <circle class="cut" cx="0.2" cy="-8" r="0.65"/>
   <ellipse cx="8.4" cy="7.6" rx="2.6" ry="3.4"/>`,
  // 7 swan a-swimming: S-necked swan on water ripples
  `<path d="M-7.5 2.5c-0.5 4 3.5 6 8.5 6c5 0 9.5 -2.6 10.5 -9c-2.6 1.6 -5.4 1.8 -8 1c-2.6 -0.8 -5 0.2 -7 1.4c-1.4 0.6 -2.6 0.8 -4 0.6z"/>
   <path d="M-1 3.4c1.6 -4.4 5.6 -7.2 10.6 -7c-1 3.6 -4.6 6.6 -9.4 7.4z"/>
   <path d="M-6.4 3.2c-2.8 -2.6 -2.4 -5.6 -0.4 -7.6c1.6 -1.6 1.4 -3.8 -0.6 -4" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/>
   <circle cx="-6.6" cy="-8.6" r="1.9"/>
   <path d="M-8.2 -9.2l-3.4 1.4l3.6 0.4z"/>
   <circle class="cut" cx="-6.4" cy="-9.1" r="0.5"/>
   <path d="M-10 9.5c2 -1.2 3.5 1.2 5.5 0s3.5 1.2 5.5 0s3.5 1.2 5.5 0s3 0.8 4 0" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  // 8 maid a-milking: milk pail with handle and a splash
  `<path d="M-7 -3h14l-1.6 12.5c-0.2 1.2 -1 1.8 -2.2 1.8h-6.4c-1.2 0 -2 -0.6 -2.2 -1.8z"/>
   <path d="M-7.5 -3a7.5 7.5 0 0 1 15 0" stroke="currentColor" stroke-width="1.4" fill="none"/>
   <path class="cut" d="M-6.4 1.6h12.8v1.4h-12.8z"/>
   <path d="M-1.2 -10.5c1.2 1.6 1.6 2.6 1.6 3.4a1.4 1.4 0 0 1 -2.8 0c0 -0.8 0.4 -1.8 1.2 -3.4z"/>
   <path d="M3 -8.6c0.8 1 1 1.6 1 2.2a1 1 0 0 1 -2 0c0 -0.6 0.3 -1.2 1 -2.2z"/>`,
  // 9 lady dancing: dancer with raised arm and a swirling skirt
  `<circle cx="0" cy="-8.6" r="2.2"/>
   <path d="M-1.4 -6h2.8l1 5h-4.8z"/>
   <path d="M1 -5.4l4.6 -4.6l0.9 0.9l-4.8 5z"/>
   <path d="M-1 -5l-4.6 2.6l-0.5 -1l4.6 -2.8z"/>
   <path d="M-2.6 -1.2h5.2c2.6 2.4 5 5.4 6 8.2c-3 1 -6 0.2 -8.6 -0.6c-2.6 0.8 -5.6 1.4 -8 0.2c1.6 -2.8 3.6 -5.4 5.4 -7.8z"/>
   <path d="M-1.6 7.4l-0.8 4.4M1.6 7.4l1.4 4.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>`,
  // 10 lord a-leaping: crowned figure mid-leap, legs split, arms up
  `<path d="M-1.6 -11.6l0.8 1.2l0.8 -1.6l0.8 1.6l0.8 -1.2l0.2 2.4h-3.6z"/>
   <circle cx="0" cy="-7" r="2"/>
   <path d="M-1.6 -4.8h3.2l0.6 6h-4.4z"/>
   <path d="M1.2 -4.4l4.6 -3.4M-1.2 -4.4l-4.6 -3.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
   <path d="M1.4 0.6l4.2 3.6l5.2 -1.6M-1.4 0.6l-4.6 3.2l-4 4.6" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  // 11 piper piping: a pipe on the diagonal with finger holes and notes
  `<path d="M-10.2 8.2l14.6 -14.6l2.4 2.4l-14.6 14.6z"/>
   <path d="M3 -8.4l3.4 -1.6l1.6 1.6l-1.6 3.4z"/>
   <circle class="cut" cx="-4" cy="4.4" r="0.7"/><circle class="cut" cx="-1.6" cy="2" r="0.7"/><circle class="cut" cx="0.8" cy="-0.4" r="0.7"/><circle class="cut" cx="3.2" cy="-2.8" r="0.7"/>
   <ellipse cx="6" cy="5.6" rx="1.8" ry="1.3" transform="rotate(-20 6 5.6)"/><path d="M7.5 5.2v-6.6l3 1" stroke="currentColor" stroke-width="1.1" fill="none"/>
   <ellipse cx="-6.6" cy="-6" rx="1.5" ry="1.1" transform="rotate(-20 -6.6 -6)"/><path d="M-5.3 -6.3v-4.6" stroke="currentColor" stroke-width="1"/>`,
  // 12 drummer drumming: a drum with crossed sticks
  `<ellipse cx="0" cy="-1.8" rx="8.4" ry="2.8"/>
   <path d="M-8.4 -1.8v8.4c0 1.6 3.8 2.8 8.4 2.8s8.4 -1.2 8.4 -2.8v-8.4c0 1.6 -3.8 2.8 -8.4 2.8s-8.4 -1.2 -8.4 -2.8z"/>
   <path class="cut" d="M-7 1.6l3.6 6.6l3.4 -6.4l3.4 6.4l3.6 -6.6v1.6l-3.6 6.6l-3.4 -6.4l-3.4 6.4l-3.6 -6.6z"/>
   <path d="M-9 -11l6 7.6M9 -11l-6 7.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
   <circle cx="-9" cy="-11" r="1.3"/><circle cx="9" cy="-11" r="1.3"/>`
];
