// TAG: the curriculum's teaching charts (decisions R14, curriculum 5.4), verbatim. These strings are
// canonical; any change here must be mirrored in the charts. Extra spots (bb-vs-early, sb-vs-open)
// are bot-only derivations and are not taught.
export const TAG_OPEN = {
  UTG: '22+,A2s+,KTs+,QTs+,J9s+,T9s,98s,87s,ATo+,KJo+',
  HJ: '22+,A2s+,K8s+,Q9s+,J9s+,T8s+,98s,87s,76s,65s,A9o+,KTo+,QTo+,JTo',
  CO: '22+,A2s+,K5s+,Q7s+,J7s+,T7s+,97s+,86s+,75s+,65s,54s,A5o+,K9o+,Q9o+,J9o+,T9o',
  BTN: '22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,85s+,74s+,64s+,53s+,43s,A2o+,K7o+,Q8o+,J8o+,T8o+,98o,87o',
  SB: '22+,A2s+,K4s+,Q6s+,J7s+,T7s+,96s+,86s+,75s+,65s,54s,A4o+,K8o+,Q9o+,J9o+,T9o',
  /** Raising limpers from the big blind (not a chart). */
  BB: 'TT+,AQs+,AKo,A5s,A4s',
} as const;

export const TAG_BB_VS_BTN = {
  threeBet: 'TT+,AJs+,KQs,A5s,A4s,AQo+',
  call:
    '22-99,A6s-ATs,A3s,A2s,K2s-KJs,Q5s-QJs,J6s-JTs,T6s+,96s+,85s+,74s+,64s+,53s+,43s,' +
    'A2o-AJo,K8o-KQo,Q9o-QJo,J9o-JTo,T8o+,98o,87o',
} as const;
export const TAG_BTN_VS_OPEN = {
  threeBet: 'QQ+,AKs,AKo,A5s',
  call: '22-JJ,ATs-AQs,KJs,KQs,QJs,JTs,T9s,98s,87s,AQo',
} as const;
