/**
 * 潮汐グラフの釣果ピン（D-184）のテスト。
 *   node frontend/tests/catch_pins.test.mjs
 *
 * 押さえるのは:
 *   - 載せるのはグラフの日付の釣果だけ。**ボウズは載せない**（時刻の出来事ではない）
 *   - **同じ潮の場所だけ曲線の上**（同じ観測所で時差 30 分以内）。違えば時刻の線の上
 *     （浜名湖の奥は舞阪より 3 時間近く遅れる。同じ時刻の曲線に置くと別の潮位置に見える）
 *   - 近い時刻（最初の 1 件から 45 分以内）は 1 本にまとめる。段（曲線／時刻の線）はまたがない
 *   - 位置の換算（時刻 → x・潮位 → y）は潮位グラフと同じ式。潮汐の届いていない日は出さない
 *   - チップは 1 件 1 行で、その釣果の詳しいところへのリンク。潮位置は**その場所の**保存値
 */
import { sliceApp } from './_slice.mjs';

const prelude = `
  function icon(name) { return '<i data-i="' + name + '"></i>'; }
  function todayInJst() { return "2026-12-19"; }
  const WEEKDAYS_EN = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  function nowInJst() { return { date: "2026-12-19", hour: 15, minute: 20, hours: 15 + 20 / 60, hhmm: "15:20" }; }
`;
const code = sliceApp([
  'export function formatJstDate(isoDate',
  'export function hoursFromHhmm(hhmm)',
  'export function addJstDays',
  'export function escapeHtml',
  'export function tidePointOfSpot',
  'export const MAZUME_WINDOW_MINUTES',
  ['export function tideLevelAt', '/**\n * 複数日を 1 本につないだ潮位グラフの SVG を返す。'],
  ['/**\n * 複数日を 1 本につないだ潮位グラフの SVG を返す。', '/**\n * 潮位の目盛りラベル。'],
  ['export const OUTCOMES', '/**\n * 釣果一覧。'],
  'export function outcomeLead',
  'export function ownerBadge',
  'export function recordTitleHtml',
  'export function recordFishName',
  'export function phaseLabel',
  ['/* ================================================================\n   潮汐グラフの釣果ピン（D-184）', 'export function wireCatchPins'],
], prelude);
const app = new Function(code + `; return { sameTide, catchPinsFor, catchPinsHtml, catchChipHtml,
  recordTitleHtml, phaseLabel, tideTimelineSvg, PIN_CLUSTER_MINUTES, PIN_SAME_TIDE_MINUTES };`)();

let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
  if (!ok) failed++;
};
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));

/* 潮汐地点（listTidePoints の形）。時差と観測所は本番の 007 / 036 と同じ値 */
const POINTS = [
  { value: 'ST:MI', station: 'MI', lagMinutes: 0 },
  { value: 'ST:OM', station: 'OM', lagMinutes: 0 },
  { value: 'AR:HN-IMAGIRI', station: 'MI', lagMinutes: 0 },
  { value: 'AR:HN-BENTEN', station: 'MI', lagMinutes: 40 },
  { value: 'AR:HN-SETO', station: 'MI', lagMinutes: 150 },
  { value: 'AR:HN-HOSOE', station: 'MI', lagMinutes: 150 },
  { value: 'AR:HN-KIGA', station: 'MI', lagMinutes: 165 },
  { value: 'AR:TEST-30', station: 'MI', lagMinutes: 30 },
];

/* ---- 同じ潮か ---- */
check('舞阪と今切口（時差 0）は同じ潮', app.sameTide('ST:MI', 'AR:HN-IMAGIRI', POINTS));
check('**舞阪と弁天島（40 分）は違う潮**', !app.sameTide('ST:MI', 'AR:HN-BENTEN', POINTS));
check('**舞阪と気賀（165 分）は違う潮**', !app.sameTide('ST:MI', 'AR:HN-KIGA', POINTS));
check('ちょうど 30 分は同じ側', app.sameTide('ST:MI', 'AR:TEST-30', POINTS) && app.PIN_SAME_TIDE_MINUTES === 30);
check('観測所が違えば違う潮（舞阪と御前崎）', !app.sameTide('ST:MI', 'ST:OM', POINTS));
check('細分地点どうしでも時差が同じなら同じ潮（猪鼻瀬戸と細江湖・150 分）', app.sameTide('AR:HN-SETO', 'AR:HN-HOSOE', POINTS));
check('相手が分からなければ同じにしない', !app.sameTide('ST:MI', null, POINTS) && !app.sameTide('ST:MI', 'AR:NONE', POINTS));
check('一覧に無い観測所でも、同じ観測所なら同じ潮', app.sameTide('ST:Z5', 'ST:Z5', POINTS));

/* ---- ピンの組み立て ---- */
const DAYS = ['2026-12-18', '2026-12-19', '2026-12-20'];
let seq = 0;
const rec = (o) => ({
  id: `r${String(seq++).padStart(2, '0')}`, is_mine: true, owner_name: 'ユーキ',
  fished_at: '2026-12-19', fished_time: '06:10:00', outcome: 'landed', is_skunked: false,
  fish_label: 'マルスズキ', length_cm: 62, catch_count: 1, spot_name: '舞阪堤',
  spot_tide_station_code: 'MI', spot_tide_area_code: null, tide_phase_tenth: 3, tide_phase_rising: true, ...o,
});
const pinsOf = (records, point = 'ST:MI') => app.catchPinsFor(records, { days: DAYS, point, points: POINTS });
{
  const pins = pinsOf([
    rec({ fished_time: '06:10:00' }),
    rec({ fished_time: '07:00:00', outcome: 'none', is_skunked: true, fish_label: null }),   // ボウズ
    rec({ fished_at: '2026-12-17', fished_time: '06:00:00' }),                                 // グラフの外の日
    rec({ fished_time: null }),                                                                // 時刻なし
  ]);
  check('**ボウズ・グラフの外の日・時刻の無い記録は載せない**', pins.length === 1 && pins[0].records.length === 1, JSON.stringify(pins.map((p) => p.key)));
  check('h は左端（昨日の 0 時）からの時間（今日の 06:10 → 30.17）', Math.abs(pins[0].h - (24 + 6 + 10 / 60)) < 1e-9, String(pins[0].h));
}
{
  const pins = pinsOf([
    rec({ fished_time: '09:30:00', spot_tide_area_code: 'HN-KIGA' }),
    rec({ fished_time: '13:50:00', spot_tide_station_code: 'OM' }),
    rec({ fished_time: '11:40:00', spot_tide_area_code: 'HN-IMAGIRI' }),
    rec({ fished_time: '12:30:00', spot_tide_station_code: null, spot_tide_area_code: null }),   // 潮の無いスポット
  ]);
  eq('**曲線の上は同じ潮の場所だけ**（今切口は曲線・気賀・御前崎・潮なしは時刻の線）',
    pins.map((p) => `${p.records[0].fished_time.slice(0, 5)}:${p.onCurve ? '曲線' : '線'}`),
    ['09:30:線', '11:40:曲線', '12:30:線', '13:50:線']);
}
check('グラフの潮汐地点が無ければ、全部を時刻の線に置く',
  pinsOf([rec({})], null).every((p) => !p.onCurve));
{
  const pins = pinsOf([rec({ fished_time: '06:25:00', id: 'b' }), rec({ fished_time: '06:10:00', id: 'a' })]);
  check('**45 分以内は 1 本にまとめる**（06:10 と 06:25）', pins.length === 1 && pins[0].records.length === 2);
  eq('まとめた中は時刻順', pins[0].records.map((r) => r.id), ['a', 'b']);
  check('まとめたピンは平均の時刻に立つ（06:17.5）', Math.abs(pins[0].h - (24 + 6 + 17.5 / 60)) < 1e-9, String(pins[0].h));
  check('鍵は最初の 1 件で決まる（「c:a」。入ってきた順に依らない）', pins[0].key === 'c:a', pins[0].key);
}
check('ちょうど 45 分はまとめる側', pinsOf([rec({ fished_time: '06:00:00' }), rec({ fished_time: '06:45:00' })]).length === 1
  && app.PIN_CLUSTER_MINUTES === 45);
check('46 分離れていれば分ける', pinsOf([rec({ fished_time: '06:00:00' }), rec({ fished_time: '06:46:00' })]).length === 2);
{
  /* 測るのは最初の 1 件から。隣どうしで測ると、40 分おきの 3 件が 1 本につながって 80 分に広がる */
  const pins = pinsOf([rec({ fished_time: '06:00:00' }), rec({ fished_time: '06:40:00' }), rec({ fished_time: '07:20:00' })]);
  eq('**つながって広がらない**（06:00・06:40 / 07:20）', pins.map((p) => p.records.length), [2, 1]);
}
check('**曲線の上と時刻の線の上はまとめない**（同じ 06:10 でも 2 本）',
  pinsOf([rec({ fished_time: '06:10:00' }), rec({ fished_time: '06:15:00', spot_tide_station_code: 'OM' })]).length === 2);
check('ピンは時刻順', (() => {
  const pins = pinsOf([rec({ fished_time: '18:00:00' }), rec({ fished_at: '2026-12-18', fished_time: '20:00:00' }), rec({ fished_time: '05:00:00', spot_tide_station_code: 'OM' })]);
  return pins.every((p, i) => i === 0 || pins[i - 1].h <= p.h) && pins[0].h === 20;
})());

/* ---- ピンの位置（潮位グラフと同じ換算） ---- */
{
  const levels = (base) => Array.from({ length: 24 }, (_, h) => base + Math.round(40 * Math.sin(h / 24 * 2 * Math.PI)));
  const tides = [{ hourly_levels_cm: levels(60) }, { hourly_levels_cm: levels(70) }, null];   // 明日はまだ届いていない
  const records = [
    rec({ fished_time: '06:00:00' }),                                     // 今日・曲線
    rec({ fished_time: '09:30:00', spot_tide_area_code: 'HN-KIGA' }),     // 今日・時刻の線
    rec({ fished_at: '2026-12-20', fished_time: '06:00:00' }),            // 明日・曲線だが潮汐がまだ無い
    rec({ fished_at: '2026-12-20', fished_time: '07:00:00', spot_tide_station_code: 'OM' }),   // 明日・時刻の線
  ];
  const pins = pinsOf(records);
  const opt = { days: DAYS, tides, dayUnits: 792, height: 278, padTop: 28, padBottom: 20, headH: 126, pins };
  const out = app.tideTimelineSvg(opt);
  const width = 792 * 3, top = 28 + 126, bottom = 278 - 20;
  const yOf = (v) => bottom - ((v - out.min) / Math.max(1, out.max - out.min)) * (bottom - top);
  const today6 = out.pinMarks.find((p) => p.key === pins.find((x) => x.records[0].fished_time === '06:00:00' && x.records[0].fished_at === '2026-12-19').key);
  check('x は時刻（今日の 06:00 → 30 時間ぶん）', Math.abs(today6.x - (30 / 72) * width) < 1e-6, String(today6.x));
  check('**曲線の上のピンの y は、その時刻の潮位の y**（今日 06:00 = 70+40cm）', Math.abs(today6.y - yOf(tides[1].hourly_levels_cm[6])) < 1e-6,
    `${today6.y} / ${yOf(tides[1].hourly_levels_cm[6])}`);
  const kiga = out.pinMarks.find((p) => !p.onCurve && p.records[0].fished_at === '2026-12-19');
  check('**時刻の線の上のピンは、いちばん下の線**（潮位では置かない）', kiga && kiga.y === bottom, kiga && String(kiga.y));
  const tomorrow = out.pinMarks.filter((p) => p.records[0].fished_at === '2026-12-20');
  check('**潮汐の届いていない日の曲線のピンは、まだ出さない**（届いてから曲線に出す。線から跳ばない）',
    tomorrow.length === 1 && !tomorrow[0].onCurve, JSON.stringify(tomorrow.map((p) => p.key)));
  check('ピンを渡さなければ pinMarks は空', app.tideTimelineSvg({ ...opt, pins: null }).pinMarks.length === 0);
}

/* ---- ピンの絵 ---- */
{
  const marks = [
    { key: 'c:a', x: 100.04, y: 200.25, onCurve: true, records: [rec({ id: 'a', fished_time: '06:10:00' }), rec({ id: 'b', fished_time: '06:25:00', fish_label: 'ヒラメ' })] },
    { key: 't:c', x: 300, y: 258, onCurve: false, records: [rec({ id: 'c', fished_time: '11:40:00', outcome: 'bite', is_skunked: true, fish_label: null })] },
  ];
  const html = app.catchPinsHtml(marks);
  check('ピンの先の位置を left / top で渡す', html.includes('left:100.0px;top:200.3px'), html.slice(0, 200));
  check('釣ったピンは landed（塗り）・別の潮は off-curve', /class="catch-pin landed" data-pin="c:a"/.test(html) && /class="catch-pin off-curve" data-pin="t:c"/.test(html));
  check('まとめた本数を添える（2）', html.includes('<span class="cp-n">2</span>'));
  check('読み上げ: 「06:10 釣果 マルスズキ、ほか 1 件」', html.includes('aria-label="06:10 釣果 マルスズキ、ほか 1 件"'));
  check('**魚種の無い記録に「魚」と足さない**（「11:40 アタリ」）', html.includes('aria-label="11:40 アタリ"'), (html.match(/aria-label="11:40[^"]*"/) ?? [''])[0]);
  check('頭の印は到達段階の印（釣った → fish・アタリ → bite）', html.includes('data-i="fish"') && html.includes('data-i="bite"'));
  check('まとまりに釣った 1 件があれば、その印にする', app.catchPinsHtml([{ key: 'c:x', x: 0, y: 0, onCurve: true,
    records: [rec({ outcome: 'lost', is_skunked: true, fish_label: null }), rec({ fish_label: 'マルスズキ' })] }]).includes('class="catch-pin landed"'));
}

/* ---- チップの中身 ---- */
{
  const html = app.catchChipHtml([
    rec({ id: 'a', fished_time: '06:10:00', length_cm: 62 }),
    rec({ id: 'b', fished_at: '2026-12-18', fished_time: '17:05:00', is_mine: false, owner_name: 'たろう', tide_phase_tenth: 7, tide_phase_rising: false }),
    rec({ id: 'c', fished_at: '2026-12-17', fished_time: '05:00:00', tide_phase_tenth: null }),
    rec({ id: 'd', spot_name: '<b>x</b>' }),
  ], { today: '2026-12-19' });
  const rows = html.split('<a class="cc-row"').slice(1);
  check('1 件 1 行・**行はその釣果の詳しいところへのリンク**', rows.length === 4 && rows[0].includes('href="record.html?id=a"'));
  check('今日は時刻だけ（06:10）', rows[0].includes('<span class="cc-time">06:10</span>'));
  check('昨日は「昨日 17:05」', rows[1].includes('<span class="cc-time">昨日 17:05</span>'));
  check('それより前は日付を添える（12.17 05:00）', rows[2].includes('<span class="cc-time">12.17 05:00</span>'));
  check('見出しは最近の釣果と同じ形（recordTitleHtml）', rows[0].includes(app.recordTitleHtml(rec({ id: 'a', length_cm: 62 }))));
  check('誰（自分／名前）', rows[0].includes('owner-badge mine') && rows[1].includes('>たろう<'));
  check('**その場所の潮位置**（上げ3分・下げ7分）', rows[0].includes('舞阪堤 · 上げ3分') && rows[1].includes('下げ7分'));
  check('潮位置が無ければ書かない（場所だけ）', rows[2].includes('<span class="cc-where">舞阪堤</span>'));
  check('場所の名前は文字として出す（HTML にしない）', rows[3].includes('&lt;b&gt;x&lt;/b&gt;') && !rows[3].includes('<b>x</b>'));
}

/* ---- 言い方の部品 ---- */
check('潮位置の言い方（上げ3分・下げ0分）', app.phaseLabel(3, true) === '上げ3分' && app.phaseLabel(0, false) === '下げ0分');
check('潮位置が欠けていれば null', app.phaseLabel(null, true) === null && app.phaseLabel(3, null) === null);
check('見出し: 釣った（大きさ・匹数）', app.recordTitleHtml(rec({ length_cm: 62, catch_count: 3 })).endsWith('マルスズキ 62cm ×3'));
check('見出し: ボウズは「何も無し」', app.recordTitleHtml(rec({ outcome: 'none', is_skunked: true, fish_label: null })).endsWith(' 何も無し'));

console.log(failed ? `\nFAIL ${failed} 件` : '\nすべて通過');
process.exit(failed ? 1 : 0);
