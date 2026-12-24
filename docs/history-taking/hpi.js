// Turns the plain-text question bank into questions, and holds the parts of the HPI that every complaint shares.
'use strict';
Object.assign(SYM, {
  saddle: ['neuro', 'numbness around the groin or buttocks', 'Namamanhid po ba ang singit, puwit o paligid ng ari?', 'Is there numbness around your groin, buttocks or genitals?'],
  incont: ['neuro', 'loss of bladder or bowel control', 'Naiihi o nadudumi po ba kayo nang hindi napipigilan?', 'Do you lose control of your urine or stool?'],
  cramps: ['msk', 'muscle cramps', 'Pinupulikat po ba kayo?', 'Do you get muscle cramps?'],
  lump: ['gen', 'lumps elsewhere', 'May nakakapa po ba kayong bukol sa leeg, kilikili, singit o ibang bahagi?', 'Have you felt lumps in your neck, armpits, groin or elsewhere?']
});
const opts = s => s ? s.split(';').map(x => x.trim().replace('=', '|')) : null;
const mk = (id, l, fil, en, ty, why = '', flag = 0) => { const k = {y: 'yn', t: 'text', n: 'num', s: 'scale'}[ty]; return q(id, l, fil, en, k || 'one', k ? null : opts(ty), {why, flag: flag === 1 ? 1 : 0, ...(flag === 2 ? {key: 1} : {})}) }; // flag: 1 = danger sign, 2 = must ask
const rows = s => s.trim().split('\n').map(r => r.split(' | ').map(x => x.trim()));
const MOD = {};
for (const [k, r] of Object.entries(RAW)) MOD[k] = {...r, ch: opts(r.ch), loc: opts(r.loc), rad: opts(r.rad), mods: opts(r.mods),
  own: rows(r.own).map(([id, l, fil, en, ty, why]) => mk(id.replace('!', ''), l, fil, en, ty, why, id.endsWith('!') ? 1 : 0)),
  ask: rows(r.ask).map(([id, why]) => [id.replace('!', ''), why, id.endsWith('!') ? 1 : 0]), risk: r.risk.split(' '), exp: (r.exp || '').split(' ').filter(Boolean)};
const GENERIC = MOD.g; delete MOD.g;
// Asked for every complaint, if its own list does not already include them.
const ALWAYS = ['fever', 'chills', 'nightsweat', 'wtloss', 'anorexia', 'nausea', 'fatigue', 'weakgen'];

/* Added to every symptom that is present, so the order of events is never lost */
const STD = [
  q('start', 'started', 'Kailan po ito nagsimula?', 'When did this start?', 'ago'),
  q('ord', 'relation to the main complaint', 'Nauna po ba ito, kasabay o sumunod?', 'Did it come before, together with or after the main complaint?', 'one', ['Before|nauna', 'Together|kasabay', 'After|sumunod', 'Long-standing|dati pa']),
  q('now', 'status', 'Naroon pa po ba ngayon?', 'Is it still there now?', 'one', ['Ongoing|oo', 'Comes and goes|pawala-wala', 'Gone|wala na'])];

/* Parts of the HPI asked for each complaint. id adds the complaint's prefix; c reads answers. */
const PARTS = (m, id, c) => {
  const f = m.f, n = m.n, Q = (i, ...r) => mk(id(i), ...r), from = (t, l) => l.map(x => ({...x, from: t}));
  return [
    ['How it began', [
      q(id('onset'), 'onset', `Kailan po mismo nagsimula ang ${f}? Anong araw at oras?`, `When exactly did the ${n} start? What day and time?`, 'ago', null, {key: 1, why: 'Write the exact date and clock time in the box if they know it.'}),
      Q('firstsx', 'very first symptom noticed', 'Ano po ang pinakaunang napansin ninyo, bago pa ang lahat?', 'What was the very first thing you noticed, before anything else?', 't', 'The first symptom often points to the organ involved.', 2),
      Q('sud', 'manner of onset', 'Biglaan po ba o unti-unti?', 'Did it start suddenly or gradually?', 'Sudden=biglaan; Gradual=unti-unti', 'A sudden start suggests a vascular, mechanical or rupture event.', 1),
      Q('peakt', 'time to reach its worst', 'Gaano po katagal mula sa simula hanggang sa pinakamalala?', 'How long from the start until it was at its worst?', 't'),
      Q('doing', 'activity and place at onset', 'Ano po ang ginagawa ninyo, at nasaan kayo, noong nagsimula ito?', 'What were you doing, and where were you, when it started?', 't'),
      Q('trig', 'events in the days before onset', 'Sa mga araw bago nito, may kakaiba po bang nangyari? Sakit, puyat, pagod, bagong gamot, biyahe, kinain o problema?', 'In the days before, did anything unusual happen: illness, lack of sleep, overwork, new medicine, travel, food or stress?', 't', 'Looks for the trigger.', 2),
      Q('react', 'first action taken', 'Ano po ang una ninyong ginawa noong naramdaman ito?', 'What did you do first when you felt it?', 't')]],
    ['What it is like', [
      Q('words', 'description in the patient’s own words', `Sa sarili po ninyong salita, ilarawan po ninyo ang ${f}.`, `In your own words, describe the ${n}.`, 't', 'Ask this before offering any choices.'),
      ...(m.ch ? [q(id('ch'), 'character', 'Alin po rito ang pinakamalapit sa nararamdaman ninyo?', 'Which of these is closest to what you feel?', 'many', m.ch)] : []),
      ...(m.loc || m.pain ? [
        q(id('loc'), 'location', m.pain ? 'Saan po mismo ang sakit? Pakituro po gamit ang isang daliri.' : 'Aling bahagi po ng katawan?', m.pain ? 'Where exactly is the pain? Please point with one finger.' : 'Which part of the body?', m.loc ? 'many' : 'text', m.loc, {key: 1}),
        Q('area', 'size of the area and depth', 'Gaano po kalawak? Nasa balat lang po ba o nasa loob?', 'How wide is the area? Is it on the surface or deep inside?', 't'),
        ...(m.own.some(o => /^(mig|first|ord|spread)$/.test(o.id)) ? [] : [Q('moved', 'change of location since onset', 'Dito po ba talaga nagsimula, o lumipat o lumawak?', 'Did it start here, or has it moved or spread?', 't')])] : []),
      ...(m.pain ? [
        q(id('rad'), 'radiation', 'Kumakalat po ba ang sakit sa ibang bahagi ng katawan?', 'Does the pain spread anywhere?', 'many', ['Does not radiate|hindi kumakalat', ...(m.rad || [])], {key: 1}),
        Q('sevst', 'severity at onset', 'Noong unang sumakit, ilan po mula 0 hanggang 10? Ang 0 ay walang sakit, ang 10 ay pinakamatindi.', 'When it first started, how bad was it from 0 to 10? 0 is no pain, 10 is the worst.', 's'),
        Q('sevmax', 'severity at its worst', 'Noong pinakamasakit po, ilan mula 0 hanggang 10?', 'At its worst, what was it from 0 to 10?', 's', '', 2),
        Q('sev', 'severity now', 'Ngayon po, ilan mula 0 hanggang 10?', 'Right now, what is it from 0 to 10?', 's')] : [])]],
    ['Timing and pattern', [
      Q('crs', 'course', 'Tuloy-tuloy po ba o pawala-wala?', 'Is it constant, or does it come and go?', 'Constant=tuloy-tuloy; Comes and goes=pawala-wala; Happened once=isang beses lang', '', 2),
      ...(c.has(id('crs'), 'Comes') ? from('comes and goes', [
        Q('frq', 'number of episodes', 'Ilang beses po sa isang araw o linggo?', 'How many times a day or week?', 't'),
        ...(m.own.some(o => o.id === 'dur' || o.id === 'len') ? [] : [Q('epi', 'length of each episode', 'Gaano po katagal ang bawat isa? Pinakamaikli at pinakamahaba?', 'How long is each one? The shortest and the longest?', 't')]),
        Q('gap', 'state between episodes', 'Sa pagitan po, balik ba kayo sa normal?', 'In between, are you completely back to normal?', 'Completely normal=normal na normal; Some symptoms remain=may naiiwan'),
        Q('lastep', 'last episode', 'Kailan po ang huli?', 'When was the last one?', 't')]) : []),
      ...(c.has(id('crs'), 'Constant') ? from('constant', [Q('fluc', 'change in intensity through the day', 'May oras po bang humihina o lumalakas ito?', 'Does it get weaker or stronger at times?', 't')]) : []),
      q(id('tod'), 'time of day', 'May oras po ba na mas malala ito?', 'Is it worse at any time of day?', 'many', ['No pattern|walang pattern', 'Early morning|madaling-araw', 'Morning|umaga', 'Afternoon|hapon', 'Night|gabi']),
      Q('wakesx', 'symptoms that wake the patient', 'Nagigising po ba kayo sa gabi dahil dito?', 'Does it wake you at night?', 'y', 'Night symptoms suggest an organic cause.', 2),
      Q('prog', 'progression', 'Kumpara po noong nagsimula, kumusta na ngayon?', 'Compared with when it started, how is it now?', 'Better=bumuti; Worse=lumala; Unchanged=walang nagbago; Resolved=nawala na', '', 2),
      Q('how', 'how it has changed', 'Paano po nag-iba? Mas madalas, mas matagal, mas matindi o may bagong sintomas?', 'How has it changed: more often, longer, stronger or with new symptoms?', 't')]],
    ['What makes it better or worse', [
      Q('agg', 'aggravating factors', 'Ano po ang napapansin ninyong nagpapalala nito?', 'What have you noticed makes it worse?', 't', 'Let the patient answer first, then go through the list below.'),
      Q('rel', 'relieving factors', 'Ano po ang nagpapagaan nito? Gaano kabilis at gaano katagal ang ginhawa?', 'What makes it better? How fast, and how long does the relief last?', 't'),
      q(id('mods'), 'effect of specific factors', 'Isa-isahin po natin. Lumalala, gumagaan o walang epekto kapag…', 'Let us go one by one: worse, better or no effect with…', 'mods', m.mods)]],
    ['Questions for this complaint', m.own.map(x => ({...x, id: id(x.id)}))]
  ];
};
const SAME = ['Same as before|tulad ng dati', 'Less|kumonti', 'More|dumami', 'None|wala'];
const BODY = [
  q('b.sevt', 'effect on daily life', 'Gaano po nito naaapektuhan ang mga gawain ninyo?', 'How much does it affect what you do every day?', 'one', ['Not at all|hindi naman', 'Heavy tasks only|mabibigat na gawain lang', 'Daily tasks|pang-araw-araw na gawain', 'Stays in bed|nakahiga na lang']),
  q('b.cant', 'activities stopped', 'Ano po ang hindi na ninyo nagagawa? Pumapasok pa po ba kayo sa trabaho o eskwela?', 'What can you no longer do? Are you still going to work or school?', 'text'),
  q('b.eat', 'food intake', 'Kumusta po ang pagkain ninyo mula nang magkasakit? Ano ang huling kinain?', 'How have you been eating since you got sick? What did you last eat?', 'one', SAME),
  q('b.drink', 'fluid intake', 'Gaano po karami ang naiinom ninyo sa isang araw?', 'How much do you drink in a day?', 'one', SAME),
  q('b.urine', 'urine output', 'Kumusta po ang ihi? Ilang beses, gaano karami at anong kulay? Kailan ang huli?', 'How is your urine: how often, how much and what color? When was the last?', 'one', SAME, {flag: 1, why: 'Falling urine output suggests dehydration, shock or kidney injury.'}),
  q('b.stool', 'bowel movement', 'Kumusta po ang pagdumi? Kailan ang huli, at ano ang itsura?', 'How are your bowel movements? When was the last, and what did it look like?', 'one', SAME),
  q('b.sleep', 'sleep since the illness', 'Nakakatulog po ba kayo? Ilang oras?', 'Are you able to sleep? How many hours?', 'one', SAME),
  q('b.act', 'self-care since the illness', 'Nakakabangon, nakakaligo at nakakapagbihis po ba kayo nang mag-isa?', 'Can you get up, bathe and dress on your own?', 'one', ['Independent|kaya mag-isa', 'Needs some help|kailangan ng tulong', 'Fully dependent|umaasa sa iba'])];
const COURSE = adm => [
  q('h.well', 'last completely well', 'Kailan po ang huling araw na maayos na maayos ang pakiramdam ninyo?', 'When was the last day you felt completely well?', 'text', null, {key: 1, why: 'This is where the HPI truly begins. It is often earlier than the patient first says.'}),
  q('h.line', 'timeline', 'Mula po noon, ano ang nangyari araw-araw hanggang ngayon?', 'From then on, what happened day by day until now?', 'table', [['How long before ' + adm, 'when'], ['What happened', 'what', 1], ['What was done', 'did', 1]], {key: 1, why: 'Keep asking “and then?” until you reach today. Each row becomes a paragraph. Write times like “3 days” or “6 hours”.'}),
  q('h.gap', 'days without symptoms in between', 'May mga araw po ba sa gitna na wala kayong naramdaman?', 'Were there days in between with no symptoms?', 'text'),
  q('h.few', 'last 24 hours before arrival', 'Ano po ang nangyari sa huling 24 oras bago kayo dumating? Paano kayo nakarating?', 'What happened in the last 24 hours before you arrived? How did you get here?', 'text', null, {key: 1}),
  q('h.today', 'reason for coming in now', 'Bakit po ngayon kayo nagpunta at hindi noon pa? Ano po ang nag-iba?', 'Why did you come now and not earlier? What changed?', 'text', null, {key: 1, why: 'Tells you what got worse, or what the patient fears most.'})];
const TREAT = adm => [
  q('h.meds', 'medicines taken for this illness', 'Ano po ang ininom o ginawa ninyo para dito? Isa-isahin po natin.', 'What have you taken or done for this? Let us go one by one.', 'table', [['Medicine or remedy', 'drug'], ['Dose', 'dose'], ['How often', 'freq'], ['Effect', 'eff'], ['For how long', 'len'], ['Who advised it', 'who']], {key: 1, why: 'Include herbal remedies, hilot, leftover antibiotics and borrowed medicines.'}),
  yn('h.consult', 'previous consultation for this illness', 'Nagpatingin na po ba kayo para dito bago ngayon? Kasama po ang center, botika at albularyo.', 'Have you seen anyone about this before today, including the health center, pharmacy or a healer?', {key: 1, fu: [q('d', 'details', 'Kailan at saan po, ano ang sinabing sakit, at ano ang ibinigay?', 'When and where, what was the diagnosis, and what was given?'), q('r', 'result of that treatment', 'Bumuti po ba pagkatapos? Bakit po kayo lumipat dito?', 'Did you get better after? Why did you come here instead?')]}),
  q('h.tests', 'tests already done and results', 'May mga test na po bang nagawa? Maaari ko po bang makita ang mga resulta?', 'Have any tests been done? May I see the results?', 'text', null, {key: 1, why: 'Write the dates, values and units.'}),
  yn('h.stop', 'missed or stopped maintenance medicine', 'May itinigil o nakaligtaan po ba kayong gamot bago nito?', 'Did you stop or miss any regular medicine before this?', {key: 1, why: 'A frequent cause of relapse in heart, lung, kidney, seizure and diabetic patients.', fu: [q('d', 'details', 'Alin po, kailan at bakit?', 'Which, when and why?')]}),
  yn('h.newm', 'new medicine started before this illness', 'May bago po ba kayong gamot, bitamina o herbal bago nito?', 'Did you start any medicine, vitamin or herbal product before this?', {key: 1, fu: [q('d', 'details', 'Ano po, at kailan sinimulan?', 'What, and when was it started?')]}),
  yn('h.prior', 'similar episode in the past', 'Nangyari na po ba ito sa inyo dati, kahit mas magaan?', 'Has this happened to you before, even a milder form?', {key: 1, fu: [q('d', 'details', 'Kailan po ang una, gaano kadalas at paano gumaling?', 'When was the first, how often, and how did it resolve?'), q('x', 'difference from past episodes', 'Ano po ang pinagkaiba nito ngayon?', 'What is different this time?')]}),
  ...(adm === 'admission' ? [q('h.ward', 'course since admission', 'Mula po nang ma-admit kayo, ano na ang ginawa sa inyo, at ano ang naging pagbabago?', 'Since you were admitted, what has been done, and what has changed?', 'text', null, {why: 'Compare with the chart. Skip this if the patient has just arrived.'})] : [])];
const EXPO = {sick: ['contact with a sick person', 'May nakasama po ba kayong may sakit?', 'Have you been around anyone who was sick?'], travel: ['recent travel', 'Nagbiyahe po ba kayo, sa probinsya, Palawan o ibang bansa?', 'Have you traveled to a province, Palawan or abroad?'], flood: ['wading in floodwater or mud', 'Lumusong po ba kayo sa baha, putik o palayan?', 'Have you waded in floodwater, mud or rice fields?'], food: ['unusual, raw or street food, or unsafe water', 'Kumain po ba kayo ng hilaw, street food o kakaibang pagkain, o uminom ng hindi siguradong tubig?', 'Have you had raw, street or unusual food, or unsafe water?'], animal: ['animal contact, bite or scratch', 'Nakagat, nakalmot o nakahawak po ba kayo ng hayop?', 'Have you been bitten or scratched by an animal, or handled one?'], hurt: ['recent injury or fall', 'Nahulog, naaksidente o nasugatan po ba kayo?', 'Have you had a fall, accident or wound?'], proc: ['recent surgery, procedure, dental work or hospital stay', 'Naoperahan, nagpabunot ng ngipin, na-catheter o naospital po ba kayo?', 'Have you had surgery, dental work, a catheter or a hospital stay?'], chem: ['exposure to smoke, chemicals or pesticides', 'Nakalanghap o nakahawak po ba kayo ng usok, kemikal o pestisidyo?', 'Have you breathed in or handled smoke, chemicals or pesticides?'], stress: ['recent major stress', 'May mabigat po ba kayong pinagdaanan kamakailan?', 'Have you been through anything difficult recently?']};
const VIEW = [
  q('h.idea', 'patient’s idea of the cause', 'Ano po sa tingin ninyo ang sanhi nito?', 'What do you think is causing this?', 'text'),
  q('h.fear', 'patient’s main worry', 'Ano po ang pinakainaalala ninyo?', 'What worries you most?', 'text'),
  q('h.hope', 'patient’s expectation', 'Ano po ang inaasahan ninyong magawa namin para sa inyo?', 'What are you hoping we can do for you?', 'text'),
  q('h.comp', 'observations of the companion', 'Sa kasama po: may napansin po ba kayong hindi pa nababanggit?', 'To the companion: did you notice anything that has not been mentioned?', 'text', null, {why: 'Companions often add what the patient forgets or minimizes.'}),
  q('h.else', 'anything not yet mentioned', 'May hindi pa po ba ako naitanong na sa tingin ninyo ay mahalaga?', 'Is there anything important that I have not asked about?', 'text', null, {key: 1, why: 'Always ask this last. It often brings out the real concern.'})];
