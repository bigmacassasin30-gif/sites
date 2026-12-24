// The question bank. Edit wording, reasons and rules here; app.js only draws and saves.
// Complaints live in complaints-1.js and complaints-2.js; the shared HPI parts live in hpi.js.
'use strict';

/* ---------- Symptoms: asked in the HPI or the ROS, answered once, shared by both ----------
   key: [system, name used in the write-up, Filipino line, English line] */
const SYM = {
  fever: ['gen', 'fever', 'Nilagnat po ba kayo?', 'Have you had a fever?'],
  chills: ['gen', 'chills', 'Giniginaw o nangangatog po ba kayo?', 'Have you had chills or shaking?'],
  nightsweat: ['gen', 'night sweats', 'Pinagpapawisan po ba kayo nang husto sa gabi, hanggang mabasa ang damit o kumot?', 'Do you sweat at night enough to soak your clothes or sheets?'],
  sweating: ['gen', 'excessive sweating', 'Pinagpawisan po ba kayo nang malamig o nang sobra?', 'Have you had cold or excessive sweating?'],
  fatigue: ['gen', 'easy fatigability', 'Madali po ba kayong mapagod?', 'Do you tire easily?'],
  weakgen: ['gen', 'generalized weakness', 'Nanghihina po ba ang buong katawan ninyo?', 'Do you feel weak all over?'],
  wtloss: ['gen', 'unintentional weight loss', 'Pumayat po ba kayo kahit hindi ninyo sinasadya?', 'Have you lost weight without trying?'],

  skintexture: ['skin', 'change in skin texture', 'May pagbabago po ba sa kutis ninyo, tulad ng paggaspang o panunuyo?', 'Any change in your skin, such as roughness or dryness?'],
  pallor: ['skin', 'pallor or change in skin color', 'Namumutla po ba kayo o nag-iba ang kulay ng balat ninyo?', 'Have you become pale, or has your skin changed color?'],
  itch: ['skin', 'pruritus', 'Nangangati po ba ang balat ninyo?', 'Is your skin itchy?'],
  rash: ['skin', 'rash', 'May lumabas po bang pantal o butlig sa balat ninyo?', 'Have you had any rash?'],
  hairnail: ['skin', 'change in hair or nails', 'May pagbabago po ba sa buhok o kuko ninyo, tulad ng paglalagas?', 'Any change in your hair or nails, such as hair loss?'],

  vision: ['eye', 'visual impairment', 'Lumabo po ba ang paningin ninyo?', 'Has your vision become blurry or worse?'],
  diplopia: ['eye', 'double vision', 'Nagdodoble po ba ang paningin ninyo?', 'Do you see double?'],
  photophobia: ['eye', 'photophobia', 'Nasisilaw po ba kayo o sumasakit ang mata sa liwanag?', 'Does light bother or hurt your eyes?'],
  eyered: ['eye', 'eye redness', 'Namumula po ba ang mata ninyo?', 'Are your eyes red?'],
  eyepain: ['eye', 'eye pain', 'Sumasakit po ba ang mata ninyo?', 'Do your eyes hurt?'],
  tearing: ['eye', 'excessive tearing', 'Madalas po bang magluha ang mata ninyo?', 'Do your eyes water a lot?'],
  eyedc: ['eye', 'eye discharge', 'May lumalabas po bang muta o nana sa mata ninyo?', 'Any discharge from your eyes?'],
  eyetrauma: ['eye', 'eye trauma', 'Natamaan o nasugatan na po ba ang mata ninyo?', 'Have your eyes ever been hit or injured?'],

  hearing: ['ear', 'hearing loss', 'Humina po ba ang pandinig ninyo?', 'Has your hearing decreased?'],
  otalgia: ['ear', 'ear pain', 'Sumasakit po ba ang tenga ninyo?', 'Do your ears hurt?'],
  eardc: ['ear', 'ear discharge', 'May lumalabas po bang tubig o nana sa tenga ninyo?', 'Any discharge from your ears?'],
  tinnitus: ['ear', 'tinnitus', 'May naririnig po ba kayong ugong o matinis na tunog sa tenga?', 'Do you hear ringing or buzzing in your ears?'],

  colds: ['ent', 'colds', 'Sinisipon po ba kayo?', 'Do you have a runny nose or colds?'],
  nasalobs: ['ent', 'nasal obstruction', 'Barado po ba ang ilong ninyo?', 'Is your nose blocked?'],
  anosmia: ['ent', 'loss of smell', 'Humina o nawala po ba ang pang-amoy ninyo?', 'Have you lost your sense of smell?'],
  epistaxis: ['ent', 'epistaxis', 'Dumudugo po ba ang ilong ninyo?', 'Do you get nosebleeds?'],
  sorethroat: ['ent', 'sore throat', 'Masakit po ba ang lalamunan ninyo?', 'Is your throat sore?'],
  dysphagia: ['ent', 'dysphagia', 'Nahihirapan po ba kayong lumunok?', 'Do you have trouble swallowing?'],
  odynophagia: ['ent', 'odynophagia', 'Masakit po bang lumunok?', 'Is it painful to swallow?'],
  hoarse: ['ent', 'hoarseness or voice change', 'Namamaos po ba kayo o nagbago ang boses ninyo?', 'Has your voice become hoarse or changed?'],
  neckmass: ['ent', 'neck mass', 'May nakakapa po ba kayong bukol sa leeg?', 'Have you felt a lump in your neck?'],
  tooth: ['ent', 'toothache or dental caries', 'Sumasakit po ba ang ngipin ninyo, o may sirang ngipin?', 'Any toothache or decayed teeth?'],
  gumbleed: ['ent', 'gum bleeding', 'Dumudugo po ba ang gilagid ninyo?', 'Do your gums bleed?'],
  mouthulcer: ['ent', 'mouth ulcers', 'May singaw po ba kayo sa bibig?', 'Any mouth sores?'],

  cough: ['resp', 'cough', 'Inuubo po ba kayo?', 'Do you have a cough?'],
  sputum: ['resp', 'sputum production', 'May plema po ba ang ubo ninyo?', 'Do you bring up phlegm?'],
  hemoptysis: ['resp', 'hemoptysis', 'May dugo po ba kapag umuubo kayo?', 'Do you cough up blood?'],
  dyspnea: ['resp', 'dyspnea', 'Nahihirapan po ba kayong huminga o hinihingal?', 'Are you short of breath?'],
  wheeze: ['resp', 'wheezing', 'May huni o sipol po ba kapag humihinga kayo?', 'Do you wheeze or whistle when you breathe?'],
  pleuritic: ['resp', 'pain on deep breathing', 'Sumasakit po ba ang dibdib kapag humihinga nang malalim o umuubo?', 'Does your chest hurt when you breathe deeply or cough?'],
  tbexp: ['resp', 'exposure to tuberculosis', 'May nakasama po ba kayong may TB o matagal nang inuubo?', 'Have you been around someone with TB or a long-standing cough?'],

  chestpain: ['cv', 'chest pain', 'Sumasakit o naninikip po ba ang dibdib ninyo?', 'Do you have chest pain or tightness?'],
  palp: ['cv', 'palpitations', 'Nararamdaman po ba ninyong mabilis o malakas ang kabog ng dibdib?', 'Do you feel your heart racing or pounding?'],
  syncope: ['cv', 'syncope', 'Nahimatay o nawalan po ba kayo ng malay?', 'Have you fainted or passed out?'],
  exdyspnea: ['cv', 'exertional dyspnea', 'Hinihingal po ba kayo kapag naglalakad o umaakyat ng hagdan?', 'Do you get breathless when walking or climbing stairs?'],
  orthopnea: ['cv', 'orthopnea', 'Nahihirapan po ba kayong huminga kapag nakahiga, at gumiginhawa kapag nakaupo?', 'Is it harder to breathe lying down, and easier sitting up?'],
  pnd: ['cv', 'paroxysmal nocturnal dyspnea', 'Nagigising po ba kayo sa gabi dahil hinahabol ang hininga?', 'Do you wake at night gasping for breath?'],

  nausea: ['gi', 'nausea', 'Nasusuka po ba kayo o naduduwal?', 'Do you feel nauseated?'],
  vomiting: ['gi', 'vomiting', 'Nagsuka po ba kayo?', 'Have you vomited?'],
  anorexia: ['gi', 'loss of appetite', 'Nawalan po ba kayo ng ganang kumain?', 'Have you lost your appetite?'],
  abdpain: ['gi', 'abdominal pain', 'Sumasakit po ba ang tiyan ninyo?', 'Do you have abdominal pain?'],
  distension: ['gi', 'abdominal distention', 'Lumaki o tumigas po ba ang tiyan ninyo?', 'Has your belly become swollen or tight?'],
  jaundice: ['gi', 'jaundice', 'Nanilaw po ba ang mata o balat ninyo?', 'Have your eyes or skin turned yellow?'],
  diarrhea: ['gi', 'diarrhea', 'Nagtatae po ba kayo o basa ang dumi?', 'Do you have loose or watery stools?'],
  constipation: ['gi', 'constipation', 'Nahihirapan po ba kayong dumumi o matigas ang dumi?', 'Are you constipated?'],
  obstipation: ['gi', 'inability to pass flatus or stool', 'Hindi po ba kayo makautot at makadumi?', 'Are you unable to pass gas or stool?'],
  bowelchange: ['gi', 'change in bowel habits', 'May pagbabago po ba sa dalas o itsura ng pagdumi ninyo?', 'Has the frequency or look of your stools changed?'],
  acholic: ['gi', 'pale stools', 'Maputla o parang putik po ba ang kulay ng dumi ninyo?', 'Are your stools pale or clay-colored?'],
  hematemesis: ['gi', 'hematemesis', 'Nagsuka po ba kayo ng dugo o parang giniling na kape?', 'Have you vomited blood or something like coffee grounds?'],
  melena: ['gi', 'melena', 'Maitim, malagkit at malansa po ba ang dumi ninyo?', 'Are your stools black, sticky and foul-smelling?'],
  hematochezia: ['gi', 'fresh blood in the stool', 'May sariwang dugo po ba sa dumi ninyo?', 'Is there fresh blood in your stool?'],
  hemorrhoid: ['gi', 'hemorrhoids', 'May almoranas po ba kayo?', 'Do you have hemorrhoids?'],
  heartburn: ['gi', 'heartburn', 'May humahapdi po bang umaakyat mula sikmura papuntang dibdib?', 'Do you get a burning feeling rising from your stomach to your chest?'],
  indigestion: ['gi', 'indigestion', 'Hindi po ba kayo matunawan o madaling mabusog?', 'Do you get indigestion or feel full quickly?'],
  hernia: ['gi', 'hernia', 'May luslos po ba kayo o bukol sa singit na lumalabas-pasok?', 'Do you have a hernia, or a groin lump that comes and goes?'],

  dysuria: ['uri', 'dysuria', 'Masakit o mahapdi po ba kapag umiihi?', 'Does it hurt or burn when you urinate?'],
  hematuria: ['uri', 'hematuria', 'May dugo po ba sa ihi ninyo?', 'Is there blood in your urine?'],
  darkurine: ['uri', 'dark or tea-colored urine', 'Nag-iba po ba ang kulay ng ihi, tulad ng kulay-tsaa?', 'Has your urine changed color, like tea?'],
  foamy: ['uri', 'foamy urine', 'Mabula po ba ang ihi ninyo?', 'Is your urine foamy?'],
  oliguria: ['uri', 'decreased urine output', 'Kumonti po ba ang ihi ninyo?', 'Are you passing less urine than usual?'],
  polyuria: ['uri', 'polyuria', 'Mas marami po ba ang ihi ninyo kaysa dati?', 'Are you passing much more urine than before?'],
  frequency: ['uri', 'urinary frequency', 'Mas madalas po ba kayong umihi, kahit kaunti lang ang lumalabas?', 'Do you urinate more often, even in small amounts?'],
  urgency: ['uri', 'urinary urgency', 'Bigla po ba kayong naiihi at mahirap pigilan?', 'Do you get a sudden urge that is hard to hold?'],
  nocturia: ['uri', 'nocturia', 'Gumigising po ba kayo sa gabi para umihi?', 'Do you wake at night to urinate?'],
  hesitancy: ['uri', 'urinary hesitancy', 'Matagal po ba bago lumabas ang ihi?', 'Does it take a while for the urine to start?'],
  stream: ['uri', 'weak or interrupted stream', 'Mahina o paputol-putol po ba ang daloy ng ihi?', 'Is the stream weak, or does it stop and start?'],
  residual: ['uri', 'sensation of incomplete voiding', 'Pagkatapos umihi, pakiramdam po ba ninyo may natitira pa?', 'After urinating, do you feel some is left?'],
  retention: ['uri', 'inability to void', 'Hindi po ba talaga kayo makaihi?', 'Are you unable to pass urine at all?'],
  flank: ['uri', 'flank pain', 'Sumasakit po ba ang tagiliran o bandang likod ninyo?', 'Do you have pain in your side or back?'],
  stones: ['uri', 'passage of stones', 'May lumabas na po bang bato sa ihi ninyo?', 'Have you ever passed a stone?'],

  penisdc: ['male', 'penile discharge', 'May lumalabas po bang nana o tubig sa ari?', 'Any discharge from the penis?'],
  genpain: ['male', 'genital or testicular pain', 'May pananakit po ba sa ari o bayag?', 'Any pain in the penis or testicles?'],
  sexdiff: ['male', 'sexual difficulty or low libido', 'May problema po ba sa pakikipagtalik o nabawasan ang gana?', 'Any sexual difficulty or loss of desire?'],
  vagdc: ['female', 'abnormal vaginal discharge', 'May hindi pangkaraniwang lumalabas po ba sa pwerta, tulad ng nana o may amoy?', 'Any unusual vaginal discharge?'],
  vagbleed: ['female', 'abnormal vaginal bleeding', 'May pagdurugo po ba kahit hindi panahon ng regla?', 'Any bleeding outside your period?'],
  dysmen: ['female', 'dysmenorrhea', 'Sumasakit po ba nang husto ang puson kapag may regla?', 'Do you have bad cramps with your period?'],
  postcoital: ['female', 'postcoital bleeding', 'Dinudugo po ba kayo pagkatapos makipagtalik?', 'Do you bleed after intercourse?'],
  pid: ['female', 'history of pelvic inflammatory disease', 'Nasabihan na po ba kayong may impeksyon sa matris?', 'Have you ever been told you had a pelvic infection?'],
  menobleed: ['female', 'postmenopausal bleeding', 'Dinugo po ba ulit kayo pagkatapos mag-menopause?', 'Have you bled since menopause?'],

  breastlump: ['breast', 'breast lump', 'May nakakapa po ba kayong bukol sa suso?', 'Have you felt a lump in your breast?'],
  breastpain: ['breast', 'breast pain', 'Sumasakit po ba ang suso ninyo?', 'Do your breasts hurt?'],
  nipple: ['breast', 'nipple discharge or change', 'May lumalabas po ba o pagbabago sa utong?', 'Any nipple discharge or change?'],

  edema: ['ext', 'edema', 'Namamanas po ba ang paa, binti o kamay ninyo?', 'Are your feet, legs or hands swollen?'],
  calfpain: ['ext', 'calf pain', 'Masakit po ba ang binti ninyo, lalo na kung isang side lang?', 'Is your calf painful, especially on one side?'],
  cyanosis: ['ext', 'cyanosis', 'Nangingitim o nagkukulay-asul po ba ang labi o mga daliri ninyo?', 'Do your lips or fingers turn blue?'],
  clubbing: ['ext', 'change in finger shape', 'Lumapad o namilog po ba ang dulo ng mga daliri ninyo?', 'Have your fingertips become wide or rounded?'],
  varicose: ['ext', 'varicose veins', 'May varicose veins po ba kayo?', 'Do you have varicose veins?'],
  limbulcer: ['ext', 'non-healing wounds', 'May sugat po ba kayo sa paa o kamay na matagal gumaling?', 'Any wounds on your feet or hands that are slow to heal?'],
  claud: ['ext', 'claudication', 'Sumasakit po ba ang binti kapag naglalakad, at nawawala kapag nagpahinga?', 'Do your calves hurt when you walk and ease when you rest?'],

  bruise: ['hema', 'easy bruising or bleeding', 'Madali po ba kayong magpasa o matagal tumigil ang pagdurugo?', 'Do you bruise easily or bleed for long?'],
  pica: ['hema', 'pica', 'Nagke-crave po ba kayo ng hindi pagkain, tulad ng yelo, papel o lupa?', 'Do you crave things like ice, paper or soil?'],

  headache: ['neuro', 'headache', 'Sumasakit po ba ang ulo ninyo?', 'Do you have headaches?'],
  dizzy: ['neuro', 'dizziness', 'Nahihilo po ba kayo?', 'Do you feel dizzy?'],
  neckstiff: ['neuro', 'neck stiffness', 'Naninigas o masakit po bang iyuko ang leeg ninyo?', 'Is your neck stiff or painful to bend?'],
  confusion: ['neuro', 'change in sensorium', 'May napansin po bang pagkalito, sobrang antok o pag-iiba ng kilos?', 'Has anyone noticed confusion, unusual sleepiness or odd behavior?'],
  seizure: ['neuro', 'seizures', 'Kinombulsyon po ba kayo?', 'Have you had a seizure?'],
  focal: ['neuro', 'weakness of one side or limb', 'May braso, binti o kalahati ng katawan po bang nanghina?', 'Has an arm, a leg or one side of your body become weak?'],
  numb: ['neuro', 'numbness or tingling', 'May namamanhid o parang tinutusok-tusok po ba?', 'Any numbness or tingling?'],
  facial: ['neuro', 'facial asymmetry', 'Tumabingi po ba ang mukha o bibig ninyo?', 'Has one side of your face drooped?'],
  speech: ['neuro', 'speech difficulty', 'Nabulol po ba kayo o nahirapang magsalita?', 'Has your speech become slurred or difficult?'],
  tremor: ['neuro', 'tremor', 'Nanginginig po ba ang kamay ninyo?', 'Do your hands shake?'],
  headtrauma: ['neuro', 'head trauma', 'Nauntog o natamaan po ba kayo sa ulo kamakailan?', 'Have you hit your head recently?'],
  halluc: ['neuro', 'hallucinations', 'May nakikita o naririnig po ba kayo na hindi napapansin ng iba?', 'Do you see or hear things that others do not?'],

  jointpain: ['msk', 'joint pain', 'Sumasakit po ba ang mga kasukasuan ninyo?', 'Do your joints hurt?'],
  jointswell: ['msk', 'joint swelling', 'Namamaga po ba ang alinmang kasukasuan?', 'Are any joints swollen?'],
  jointstiff: ['msk', 'joint stiffness', 'Naninigas po ba ang mga kasukasuan, lalo na sa umaga?', 'Are your joints stiff, especially in the morning?'],
  myalgia: ['msk', 'muscle pain', 'Sumasakit po ba ang mga kalamnan ninyo?', 'Do your muscles ache?'],
  backpain: ['msk', 'back pain', 'Sumasakit po ba ang likod ninyo?', 'Do you have back pain?'],

  heatint: ['endo', 'heat intolerance', 'Naiinitan po ba kayo kahit hindi naman mainit para sa iba?', 'Do you feel hot when others do not?'],
  coldint: ['endo', 'cold intolerance', 'Nilalamig po ba kayo kahit hindi naman malamig para sa iba?', 'Do you feel cold when others do not?'],
  polydipsia: ['endo', 'polydipsia', 'Lagi po ba kayong uhaw?', 'Are you always thirsty?'],
  polyphagia: ['endo', 'polyphagia', 'Lagi po ba kayong gutom kahit kumakain nang marami?', 'Are you always hungry even though you eat a lot?'],

  lowmood: ['psy', 'depressed mood', 'Nitong nakaraang dalawang linggo, madalas po ba kayong malungkot o nawawalan ng pag-asa?', 'In the past two weeks, have you often felt down or hopeless?'],
  anhedonia: ['psy', 'loss of interest', 'Nawalan po ba kayo ng gana sa mga dati ninyong ikinatutuwa?', 'Have you lost interest in things you used to enjoy?'],
  anxiety: ['psy', 'anxiety', 'Madalas po ba kayong kabahan o mag-alala nang sobra?', 'Do you often feel anxious or worry too much?'],
  moodswing: ['psy', 'mood swings', 'Mabilis po bang magbago ang mood ninyo nang walang dahilan?', 'Does your mood change quickly for no reason?'],
  insomnia: ['psy', 'sleep disturbance', 'Nahihirapan po ba kayong matulog?', 'Do you have trouble sleeping?'],
  safety: ['psy', 'thoughts of self-harm', 'Minsan po, kapag mabigat ang pinagdadaanan, naiisip ng tao na saktan ang sarili. Naisip na po ba ninyo iyon?', 'Sometimes when things are heavy, people think about hurting themselves. Have you had thoughts like that?']
};
const SYSTEMS = [['gen', 'General'], ['skin', 'Skin'], ['eye', 'Eyes'], ['ear', 'Ears'], ['ent', 'Nose, throat and mouth'], ['resp', 'Respiratory'], ['cv', 'Cardiovascular'], ['gi', 'Gastrointestinal'], ['uri', 'Urinary'], ['male', 'Genitoreproductive'], ['female', 'Genitoreproductive'], ['breast', 'Breast'], ['ext', 'Extremities'], ['hema', 'Hematopoietic'], ['neuro', 'Nervous system'], ['msk', 'Musculoskeletal'], ['endo', 'Endocrine'], ['psy', 'Psychiatric']];

/* A question: q(id, label, Filipino, English, type, options, extra)
   types: yn, one, many, text, num, scale, ago (how long ago), table. An option is "English|Filipino hint". */
const q = (id, l, fil, en, ty = 'text', o = null, x = {}) => ({id, l, fil, en, ty, o, ...x});
const yn = (id, l, fil, en, x) => q(id, l, fil, en, 'yn', null, x);

/* ---------- What to ask next when a symptom is present ---------- */
const FU = {
  fever: [q('max', 'highest temperature', 'Ano po ang pinakamataas na temperatura? Paano po sinukat?', 'What was the highest temperature, and how was it taken?'), q('day', 'started', 'Kailan po nagsimula ang lagnat?', 'When did the fever start?', 'ago'), q('pattern', 'pattern', 'Tuloy-tuloy po ba ang lagnat o pabalik-balik?', 'Is the fever constant or does it come and go?', 'one', ['Continuous|tuloy-tuloy', 'Intermittent|nawawala at bumabalik', 'Mostly in the afternoon or night|sa hapon o gabi'])],
  wtloss: [q('amt', 'amount', 'Ilang kilo po ang nabawas, at sa loob ng gaano katagal?', 'How many kilos, and over how long?'), q('sign', 'noticed by', 'Lumuwag po ba ang mga damit ninyo?', 'Have your clothes become loose?')],
  rash: [q('where', 'site and spread', 'Saan po unang lumabas, at kumalat po ba?', 'Where did it first appear, and did it spread?'), q('look', 'appearance', 'Ano po ang itsura? Makati, masakit o may tubig po ba?', 'What does it look like? Itchy, painful or blistering?')],
  cough: [q('dur', 'started', 'Kailan po nagsimula ang ubo?', 'When did the cough start?', 'ago'), q('type', 'type', 'Tuyo po ba o may plema?', 'Is it dry or with phlegm?', 'one', ['Dry|tuyo', 'Productive|may plema'])],
  sputum: [q('col', 'color', 'Ano po ang kulay ng plema?', 'What color is it?', 'one', ['Clear or white|malinaw o puti', 'Yellow or green|dilaw o berde', 'Rusty|kulay-kalawang', 'Pink and frothy|pink at mabula']), q('amt', 'amount per day', 'Gaano po karami sa isang araw, sa kutsara?', 'How much a day, in spoonfuls?')],
  hemoptysis: [q('amt', 'amount', 'Gaano po karaming dugo? Bahid lang, kutsara o isang tasa?', 'How much blood: streaks, a spoonful or a cup?', 'one', ['Streaks|bahid lang', 'Spoonfuls|ilang kutsara', 'About a cup or more|isang tasa o higit pa']), q('times', 'number of episodes', 'Ilang beses na po ito nangyari?', 'How many times has this happened?')],
  dyspnea: [q('when', 'occurs', 'Kailan po kayo hinihingal?', 'When do you get breathless?', 'many', ['At rest|kahit nakapahinga', 'With daily tasks|sa simpleng gawain', 'With heavy exertion|sa mabigat na gawain', 'Lying down|kapag nakahiga']), q('start', 'started', 'Kailan po nagsimula?', 'When did it start?', 'ago')],
  chestpain: [q('char', 'character', 'Ano po ang pakiramdam ng sakit?', 'What does the pain feel like?', 'one', ['Pressure or heaviness|mabigat, parang dinadaganan', 'Sharp|parang tinutusok', 'Burning|mahapdi', 'Tearing|parang napupunit']), q('trig', 'triggers', 'Kailan po ito sumasakit? Kapag pagod, humihinga o pagkakain?', 'When does it hurt: with effort, breathing or after meals?'), q('rad', 'radiation', 'Kumakalat po ba ang sakit sa braso, panga o likod?', 'Does it spread to the arm, jaw or back?')],
  palp: [q('ep', 'episodes', 'Gaano po katagal bawat isa, at biglaan po ba ang simula at tigil?', 'How long does each last, and does it start and stop suddenly?'), q('reg', 'rhythm', 'Regular po ba ang tibok o parang may lumalaktaw?', 'Is the beat regular, or does it skip?')],
  syncope: [q('before', 'before the event', 'Ano po ang ginagawa at naramdaman ninyo bago mawalan ng malay?', 'What were you doing and feeling just before?'), q('dur', 'duration and recovery', 'Gaano po katagal, at malinaw po ba agad ang isip pagkagising?', 'How long was it, and were you clear-headed right after?')],
  orthopnea: [q('pillow', 'pillows used', 'Ilang unan po ang gamit ninyo para makahinga nang maayos?', 'How many pillows do you need?', 'num')],
  vomiting: [q('n', 'episodes per day', 'Ilang beses po sa isang araw?', 'How many times a day?', 'num'), q('what', 'content', 'Ano po ang laman ng suka?', 'What came up?', 'many', ['Food|pagkain', 'Clear fluid|tubig', 'Yellow or green|dilaw o berde', 'Blood or coffee-ground|dugo o parang kape', 'Fecal-smelling|amoy dumi']), yn('proj', 'projectile vomiting', 'Malakas po ba ang buga ng suka?', 'Was it forceful or projectile?')],
  diarrhea: [q('n', 'stools per day', 'Ilang beses po sa isang araw?', 'How many times a day?', 'num'), q('what', 'character', 'Ano po ang itsura ng dumi?', 'What do the stools look like?', 'many', ['Watery|parang tubig', 'Rice-water|parang hugas-bigas', 'Mucoid|may uhog', 'Bloody|may dugo', 'Oily|mamantika'])],
  abdpain: [q('where', 'location', 'Saan po banda ang sakit? Pakituro po.', 'Where is the pain? Please point.', 'many', ['Epigastric|sikmura', 'Right upper|kanan, itaas', 'Left upper|kaliwa, itaas', 'Around the navel|paligid ng pusod', 'Right lower|kanan, ibaba', 'Left lower|kaliwa, ibaba', 'Suprapubic|puson', 'Diffuse|buong tiyan']), q('char', 'character and severity', 'Ano po ang pakiramdam ng sakit, at gaano kasakit mula 0 hanggang 10?', 'What does it feel like, and how bad is it from 0 to 10?')],
  jaundice: [q('start', 'started', 'Kailan po napansin ang paninilaw?', 'When was it noticed?', 'ago')],
  hematemesis: [q('amt', 'amount and episodes', 'Gaano po karami, at ilang beses?', 'How much, and how many times?')],
  melena: [q('amt', 'episodes', 'Ilang beses po, at kailan ang huli?', 'How many times, and when was the last?')],
  hematochezia: [q('mix', 'relation to stool', 'Nakahalo po ba sa dumi, o tumutulo pagkatapos dumumi?', 'Is it mixed in the stool or dripping after?', 'one', ['Mixed with stool|nakahalo', 'Drips or coats the stool|tumutulo o nasa ibabaw'])],
  edema: [q('where', 'distribution', 'Isang side lang po ba o pareho? Hanggang saan ang manas?', 'One side or both, and how far up?'), q('time', 'timing', 'Mas malala po ba sa umaga o sa gabi?', 'Is it worse in the morning or at night?')],
  headache: [q('char', 'character and site', 'Saan po banda, at ano ang pakiramdam? Pumipintig o parang pinipisil?', 'Where is it, and does it throb or press?'), q('on', 'onset', 'Biglaan po ba itong sumakit nang matindi?', 'Did it come on suddenly and severely?', 'one', ['Sudden and severe|biglaan at matindi', 'Gradual|unti-unti'])],
  dizzy: [q('type', 'type', 'Umiikot po ba ang paligid, o parang hihimatayin?', 'Does the room spin, or do you feel faint?', 'one', ['Spinning|umiikot', 'Lightheaded|parang hihimatayin', 'Unsteady|nawawalan ng balanse'])],
  seizure: [q('desc', 'description', 'May nakakita po ba? Ano ang itsura at gaano katagal?', 'Did anyone see it? What did it look like and how long was it?')],
  focal: [q('part', 'part affected', 'Aling bahagi po ng katawan?', 'Which part of the body?'), q('time', 'last known well', 'Anong oras po kayo huling nasa maayos na kalagayan?', 'What time were you last completely well?')],
  numb: [q('part', 'part affected', 'Aling bahagi po, at kailan nagsimula?', 'Which part, and since when?')],
  dysuria: [q('since', 'started', 'Kailan po nagsimula?', 'When did it start?', 'ago')],
  hematuria: [q('when', 'timing in the stream', 'Sa simula, sa dulo o buong pag-ihi po ba may dugo?', 'Is the blood at the start, the end or throughout?', 'one', ['Start|simula', 'End|dulo', 'Throughout|buong pag-ihi']), yn('clot', 'blood clots', 'May buo-buong dugo po ba?', 'Are there clots?')],
  nocturia: [q('n', 'times per night', 'Ilang beses po sa isang gabi?', 'How many times a night?', 'num')],
  jointpain: [q('which', 'joints involved', 'Aling mga kasukasuan po?', 'Which joints?')],
  neckmass: [q('desc', 'description', 'Kailan po napansin, lumalaki po ba, at masakit po ba?', 'When was it noticed, is it growing, and is it painful?')],
  breastlump: [q('desc', 'description', 'Saang side po, kailan napansin, at lumalaki po ba?', 'Which side, since when, and is it growing?')],
  tbexp: [q('who', 'contact', 'Sino po, kailan, at nagpagamot po ba sila?', 'Who, when, and were they treated?')],
  headtrauma: [q('desc', 'details', 'Kailan at paano po nangyari? Nawalan po ba ng malay?', 'When and how did it happen? Any loss of consciousness?')]
};

/* ---------- Live alerts: y(id) is true for a yes, has(id, text) checks a choice, cc(key) checks the complaint ---------- */
const ALERTS = [
  [c => c.cc('chest') && (c.has('chest.ch', 'Pressure') || c.has('chest.ch', 'tightness')) && (c.y('s.sweating') || c.has('chest.rad', 'arm') || c.has('chest.rad', 'Jaw') || c.has('chest.dur', '20 minutes or') || c.y('chest.rest') || c.y('chest.cres') || c.y('chest.same') || c.y('s.nausea') || c.y('s.dyspnea')), 'Possible acute coronary syndrome', 'Tell your resident now and ask for an ECG. Finish the history after.'],
  [c => c.cc('chest') && (c.has('chest.ch', 'Tearing') || (c.has('chest.sud', 'Sudden') && c.has('chest.rad', 'Back'))), 'Possible aortic dissection', 'Tell your resident now. Ask about hypertension and check for unequal pulses.'],
  [c => (c.cc('chest') || c.cc('dysp') || c.cc('edema')) && (c.y('s.calfpain') || c.has('edema.loc', 'One leg') || c.has('edema.side', 'One is') || c.y('chest.immob') || c.y('dysp.immob')) && (c.cc('dysp') || c.y('s.dyspnea') || c.cc('chest') || c.y('s.chestpain')), 'Possible pulmonary embolism', 'Tell your resident now. Ask about recent surgery, long travel or bed rest, cancer, and hormone use.'],
  [c => c.has('dysp.level', 'At rest') || c.has('s.dyspnea.when', 'At rest') || c.y('dysp.talk'), 'Breathless at rest', 'Get help and check oxygen saturation before going on.'],
  [c => c.cc('fever') && (['abdpain', 'vomiting', 'gumbleed', 'epistaxis', 'confusion', 'melena', 'vagbleed'].some(k => c.y('s.' + k)) || c.y('fever.vomn') || c.y('fever.stand') || c.y('fever.cold')), 'Possible dengue warning sign', 'If dengue is suspected, tell your resident. Ask about urine output, fluid intake and day of illness.'],
  [c => (c.cc('fever') || c.y('s.fever')) && (c.y('s.neckstiff') || c.y('s.confusion') || c.cc('alt') || c.y('s.seizure')), 'Possible meningitis or sepsis', 'Tell your resident now.'],
  [c => c.cc('head') && (c.has('head.peak', 'Within one minute') || c.y('head.worst')), 'Possible subarachnoid hemorrhage', 'Tell your resident now. Note the exact time it started.'],
  [c => c.y('s.focal') || c.y('s.facial') || c.y('s.speech') || (c.cc('weak') && c.has('weak.loc', 'One side') && c.has('weak.sud', 'Sudden')), 'Possible stroke', 'Tell your resident now. Get the exact time the patient was last well.'],
  [c => c.fertile && (c.cc('abd') || c.y('s.abdpain')) && (c.y('s.vagbleed') || c.y('o.missed') || c.y('s.syncope')), 'Possible ectopic pregnancy', 'Tell your resident now and ask for a pregnancy test.'],
  [c => (c.cc('abd') || c.cc('vomit') || c.cc('cons')) && c.y('s.obstipation') && (c.y('s.distension') || c.y('s.vomiting') || c.cc('vomit')), 'Possible bowel obstruction', 'Tell your resident. Ask about past abdominal surgery and hernia.'],
  [c => c.cc('abd') && c.has('abd.sud', 'Sudden') && Math.max(c.num('abd.sevst'), c.num('abd.sevmax'), c.num('abd.sev')) >= 8, 'Sudden, severe abdominal pain', 'Tell your resident now. Consider perforation, ischemia, torsion or a ruptured vessel.'],
  [c => (c.cc('jaun') || c.y('s.jaundice')) && (c.cc('fever') || c.y('s.fever')) && (c.cc('abd') || c.y('s.abdpain')), 'Possible cholangitis', 'Fever, jaundice and abdominal pain together: tell your resident now.'],
  [c => (c.cc('gib') || c.y('s.melena') || c.y('s.hematemesis') || c.y('s.hematochezia')) && (c.y('s.syncope') || c.y('s.dizzy') || c.y('gib.stand')), 'Bleeding with signs of volume loss', 'Tell your resident now and check vital signs.'],
  [c => (c.cc('diar') || c.cc('vomit')) && (c.y('diar.drink') || c.y('vomit.drink') || c.y('diar.stand') || c.y('s.oliguria')), 'Possible significant dehydration', 'Tell your resident. Check vital signs, mucosa, skin turgor and urine output.'],
  [c => c.y('s.saddle') || ((c.y('s.retention') || c.y('s.incont')) && (c.cc('weak') || c.y('s.focal') || c.y('s.backpain'))), 'Possible spinal cord or cauda equina compression', 'Tell your resident now. Ask about numbness around the groin and loss of bowel control.'],
  [c => c.cc('joint') && (c.y('s.fever') || c.cc('fever')) && (c.y('s.jointswell') || c.y('joint.bear') || c.y('joint.hot')), 'Possible septic arthritis', 'Tell your resident now.'],
  [c => c.long('cough.onset', 14) || c.y('cough.wk') || c.long('s.cough.dur', 14) || c.long('fever.onset', 14) || c.long('s.fever.day', 14) || c.long('s.nightsweat.start', 14) || c.long('s.wtloss.start', 14) || c.long('wt.onset', 14), 'Possible tuberculosis', 'Cough, unexplained fever, night sweats or weight loss for two weeks or more is presumptive TB under DOH rules. Give a mask if coughing and tell your resident.'],
  [c => c.y('rash.muc') || c.y('rash.peel'), 'Possible severe drug reaction', 'Tell your resident now. List every medicine from the past two months.'],
  [c => c.y('rash.swell') || c.y('dysp.allergen') || (c.cc('rash') && c.y('s.dyspnea')), 'Possible anaphylaxis', 'Get help now. Check the airway, breathing and blood pressure.'],
  [c => c.y('seiz.clus') || c.num('seiz.len') >= 5, 'Possible status epilepticus', 'Get help now if the seizure is ongoing or the patient has not recovered.'],
  [c => c.cc('faint') && (c.y('faint.exert') || c.has('faint.pos', 'Lying') || c.y('s.palp') || c.y('s.chestpain') || c.y('f.sudden')), 'Possible cardiac cause of fainting', 'Tell your resident now and ask for an ECG.'],
  [c => c.cc('palp') && (c.y('s.syncope') || c.y('s.chestpain')), 'Palpitations with a danger sign', 'Tell your resident now and ask for an ECG.'],
  [c => c.y('head.preg') || (c.cc('head') && c.has('o.status', 'Pregnant')), 'Headache in pregnancy or after birth', 'Check blood pressure now and tell your resident. Consider preeclampsia.'],
  [c => c.y('dysph.sal') || c.y('dysph.stuck'), 'Possible esophageal obstruction', 'Keep the patient from eating or drinking and tell your resident now.'],
  [c => c.y('mass.stuck'), 'Possible strangulated hernia', 'Tell your resident now.'],
  [c => c.y('vomit.tox') || c.y('alt.tox'), 'Possible poisoning or overdose', 'Tell your resident now. Do not leave the patient alone. Keep any bottles or packets.'],
  [c => c.y('bleed.safe'), 'The patient may not be safe at home', 'Speak alone with the patient and tell your resident.'],
  [c => c.has('s.hemoptysis.amt', 'cup'), 'Large-volume hemoptysis', 'Get help now.'],
  [c => c.y('s.safety'), 'The patient may be at risk of self-harm', 'Stay with the patient, stay calm, and tell your resident or the nurse now.']
];

/* ---------- The rest of the history ---------- */
const IDENT = [
  q('p.init', 'initials', 'Magandang araw po. Ako po si ___, medical student. Maaari ko po ba kayong makausap tungkol sa inyong kalagayan?', 'Good day. I am ___, a medical student. May I talk with you about your condition?', 'text', null, {ph: 'Initials only, such as J.D.', why: 'Get consent first. Keep the full name and birthday out of this app and write them only in your report.'}),
  q('p.civil', 'civil status', 'May asawa po ba kayo?', 'Are you married?', 'one', ['Single|walang asawa', 'Married|may asawa', 'Living with a partner|may kinakasama', 'Separated|hiwalay', 'Widowed|balo']),
  q('p.nat', 'nationality', 'Ano po ang nasyonalidad ninyo?', 'What is your nationality?', 'one', ['Filipino', 'Other']),
  q('p.rel', 'religion', 'Ano po ang relihiyon ninyo?', 'What is your religion?', 'text', null, {why: 'Can affect diet, fasting and consent to blood transfusion.'}),
  q('p.city', 'current residence (city only)', 'Saan pong lungsod o bayan kayo nakatira, at gaano na katagal?', 'What city or town do you live in, and for how long?', 'text', null, {ph: 'City or town only'}),
  q('p.birth', 'place of birth', 'Saan po kayo ipinanganak?', 'Where were you born?'),
  q('p.nadm', 'number of admissions', 'Pang-ilang beses na po kayong na-admit, kasama ngayon?', 'How many times have you been admitted, including now?', 'num'),
  q('p.date', 'date of admission or consult', 'Kailan po kayo na-admit o nagpatingin?', 'When were you admitted or seen?'),
  q('p.src', 'source of the history', '', 'Who is giving the history? Do not ask; note it yourself.', 'one', ['Patient', 'Patient and relative', 'Relative only']),
  q('p.rely', 'reliability', '', 'How reliable is the history? Judge this yourself; you can change it at the end.', 'one', ['Good', 'Fair', 'Poor'])];
const YR = q('since', 'diagnosed', 'Kailan po na-diagnose, at sino ang nagsabi?', 'When was it diagnosed, and by whom?');
const CARE = [q('tx', 'treatment', 'Ano po ang gamot ninyo para rito? Nakakaligtaan po ba?', 'What do you take for it? Do you miss doses?'), q('ctl', 'control and complications', 'Kontrolado po ba? Kailan ang huling check-up, at may komplikasyon po ba?', 'Is it controlled? When was the last check-up, and are there complications?')];
const ILL = {htn: ['hypertension', 'Altapresyon', [YR, ...CARE, q('bp', 'usual and highest BP', 'Ano po ang karaniwan at pinakamataas na BP ninyo?', 'What are your usual and highest blood pressures?')]], dm: ['diabetes mellitus', 'Diabetes', [YR, ...CARE, q('sugar', 'usual blood sugar or HbA1c', 'Ano po ang karaniwang blood sugar o huling HbA1c?', 'What is your usual blood sugar or last HbA1c?')]], chol: ['dyslipidemia', 'Mataas na kolesterol'], heart: ['heart disease', 'Sakit sa puso'], stroke: ['stroke', 'Stroke'], asthma: ['asthma or COPD', 'Hika o COPD', [YR, ...CARE, q('att', 'last attack and past admissions', 'Kailan po ang huling atake? Na-intubate na po ba kayo?', 'When was the last attack? Have you ever been intubated?')]], tb: ['tuberculosis', 'TB', [q('since', 'details', 'Kailan po, at natapos ba ninyo ang gamutan? Ilang buwan?', 'When, and did you finish treatment? How many months?')]], kidney: ['kidney disease', 'Sakit sa bato'], stones: ['kidney stones or gallstones', 'Bato sa bato o apdo'], liver: ['liver disease or hepatitis', 'Sakit sa atay o hepatitis'], ulcer: ['peptic ulcer disease', 'Ulcer sa sikmura'], thyroid: ['thyroid disease or goiter', 'Sakit sa thyroid o goiter'], cancer: ['cancer', 'Kanser'], gout: ['arthritis or gout', 'Arthritis, rayuma o gout'], blood: ['anemia or bleeding disorder', 'Anemia o sakit sa dugo'], hiv: ['HIV or immune deficiency', 'HIV o mahinang immune system'], psych: ['mental health condition', 'Kondisyon sa mental health'], epil: ['epilepsy', 'Epilepsy']};
const CHILD = {measles: ['measles', 'Tigdas'], pox: ['chickenpox', 'Bulutong'], mumps: ['mumps', 'Beke'], rubella: ['rubella', 'Tigdas-hangin'], rheum: ['rheumatic fever', 'Rheumatic fever'], dengue: ['dengue fever', 'Dengue'], typhoid: ['typhoid fever', 'Tipus'], polio: ['polio', 'Polio'], pert: ['pertussis or diphtheria', 'Tuspirina o dipterya']};
const FAM = {htn: ['hypertension', 'Altapresyon'], dm: ['diabetes mellitus', 'Diabetes'], heart: ['heart disease', 'Sakit sa puso'], sudden: ['sudden or early cardiac death', 'Biglaang pagkamatay dahil sa puso'], stroke: ['stroke', 'Stroke'], cancer: ['cancer', 'Kanser'], tb: ['tuberculosis', 'TB'], asthma: ['asthma or allergies', 'Hika o allergy'], kidney: ['kidney disease', 'Sakit sa bato'], liver: ['liver disease or hepatitis', 'Sakit sa atay o hepatitis'], thyroid: ['thyroid disease', 'Sakit sa thyroid'], arth: ['arthritis or gout', 'Arthritis o gout'], psych: ['mental illness', 'Kondisyon sa mental health']};
const VAX = {covid: ['COVID-19 vaccine', 'Bakuna sa COVID-19', 'Ilang dose po, anong brand at may booster ba?'], flu: ['influenza vaccine this year', 'Bakuna sa flu ngayong taon', 'Kailan po?'], pneumo: ['pneumococcal vaccine', 'Bakuna sa pulmonya', 'Kailan po?'], hepb: ['hepatitis B vaccine', 'Bakuna sa hepatitis B', 'Ilang dose po?'], tet: ['tetanus booster', 'Bakuna sa tetano', 'Kailan po ang huli?'], hpv: ['HPV vaccine', 'Bakuna sa HPV', 'Ilang dose po?']};
const PAST = [
  q('m.meds', 'maintenance medications', 'Ano pong mga gamot ang iniinom ninyo araw-araw? Kung dala ninyo, maaari ko po bang makita?', 'What medicines do you take every day? May I see them if you have them?', 'table', [['Medicine', 'drug'], ['Dose', 'dose'], ['How often', 'freq'], ['Since', 'since'], ['Missed doses?', 'adh']]),
  yn('m.nsaid', 'use of pain relievers, steroids or blood thinners', 'Umiinom po ba kayo ng gamot sa sakit, steroid o pampalabnaw ng dugo?', 'Do you take pain relievers, steroids or blood thinners?', {fu: [q('d', 'details', 'Alin po, at gaano kadalas?', 'Which, and how often?')]}),
  yn('m.herbal', 'use of herbal medicine or supplements', 'Umiinom po ba kayo ng herbal, vitamins o supplements?', 'Do you take herbal medicine, vitamins or supplements?', {fu: [q('d', 'details', 'Ano po, at gaano kadalas?', 'What, and how often?')]}),
  yn('m.allergy', 'allergies', 'May allergy po ba kayo sa gamot, pagkain o iba pa?', 'Are you allergic to any medicine, food or anything else?', {flag: 1, fu: [q('d', 'allergen and reaction', 'Saan po, at ano ang nangyari? Pantal, pamamaga o hirap huminga?', 'To what, and what happened? Rash, swelling or trouble breathing?')]}),
  yn('m.hosp', 'previous hospitalization', 'Na-ospital na po ba kayo dati?', 'Have you been hospitalized before?', {fu: [q('d', 'hospitalizations', 'Kailan po, saan, bakit at ano ang ginawa?', 'When, where, why and what was done?', 'table', [['Year', 'y'], ['Hospital', 'h'], ['Diagnosis', 'dx'], ['Treatment and complications', 'tx']])]}),
  yn('m.surg', 'previous surgery', 'Naoperahan na po ba kayo?', 'Have you had any surgery?', {fu: [q('d', 'surgeries', 'Kailan po, saan, para saan at may komplikasyon po ba?', 'When, where, what for, and any complications?', 'table', [['Year', 'y'], ['Hospital', 'h'], ['Procedure and reason', 'dx'], ['Complications', 'tx']])]}),
  yn('m.inj', 'previous serious injury or accident', 'Naaksidente na po ba kayo nang malubha?', 'Have you had a serious accident or injury?', {fu: [q('d', 'details', 'Kailan po, at ano ang nangyari?', 'When, and what happened?')]}),
  yn('m.trans', 'previous blood transfusion', 'Nasalinan na po ba kayo ng dugo?', 'Have you ever had a blood transfusion?', {fu: [q('d', 'date, reason and reaction', 'Kailan po, bakit, at nagkaroon po ba ng reaksyon?', 'When, why, and was there a reaction?')]})];
const OB = (c) => [
  q('o.menarche', 'menarche', 'Ilang taon po kayo noong unang niregla?', 'How old were you at your first period?', 'num', null, {u: 'years old'}),
  q('o.status', 'menstrual status', 'Nireregla pa po ba kayo?', 'Do you still have periods?', 'one', ['Regular|regular', 'Irregular|hindi regular', 'Pregnant|buntis', 'Menopausal|menopause na']),
  ...(c.has('o.status', 'Menopausal') ? [q('o.meno', 'age at menopause', 'Ilang taon po kayo noong nag-menopause?', 'How old were you at menopause?', 'num', null, {u: 'years old', from: 'menopausal'})] : [
    q('o.lmp', 'last menstrual period', 'Kailan po ang unang araw ng huling regla ninyo?', 'What was the first day of your last period?', 'text', null, {flag: 1, why: 'Pregnancy changes the differentials, the imaging and the medicines.'}),
    yn('o.missed', 'late or missed period', 'Delayed po ba kayo ngayon, o posible bang buntis?', 'Is your period late, or could you be pregnant?', {flag: 1, why: 'Late period with abdominal pain is ectopic pregnancy until ruled out.'}),
    q('o.pmp', 'previous menstrual period', 'Kailan po ang regla bago niyan?', 'When was the period before that?'),
    q('o.flow', 'interval, duration and pads per day', 'Ilang araw po ang pagitan, gaano katagal, at ilang pads sa isang araw?', 'How many days apart, how long, and how many pads a day?')]),
  q('o.g', 'number of pregnancies (gravidity)', 'Ilang beses na po kayong nabuntis, kasama ang nakunan?', 'How many times have you been pregnant, including losses?', 'num', null, {why: 'Ask gently. Some patients have had a loss.'}),
  ...(c.num('o.g') > 0 ? [q('o.tpal', 'term, preterm, abortion, living', 'Ilan po ang umabot sa kabuwanan, kulang sa buwan, nakunan, at buhay ngayon?', 'How many were term, preterm, lost, and are living now?', 'text', null, {ph: 'T-P-A-L, such as 2-0-1-2', from: 'pregnancies', why: 'Term is 37 weeks and up. Preterm is 20 weeks to before 37 weeks.'}), q('o.preg', 'pregnancies', 'Pakikwento po ang bawat pagbubuntis.', 'Please tell me about each pregnancy.', 'table', [['Year', 'y'], ['Weeks', 'w'], ['Delivery', 'd'], ['Place', 'p'], ['Sex and weight', 'b'], ['Complications', 'c']], {from: 'pregnancies'})] : []),
  q('o.contra', 'contraceptive use', 'Gumagamit po ba kayo ng family planning? Anong klase?', 'Do you use any family planning method? Which?', 'many', ['None|wala', 'Pills', 'Injectable', 'Implant', 'IUD', 'Condom', 'Natural or withdrawal|natural', 'Ligation|nagpatali'])];
const SOCIAL = c => [
  q('x.educ', 'educational attainment', 'Ano po ang pinakamataas na natapos ninyo sa pag-aaral?', 'What is the highest level of school you finished?', 'one', ['No schooling', 'Elementary', 'High school', 'Vocational', 'College', 'Postgraduate']),
  q('x.job', 'occupation and hazards', 'Ano po ang trabaho ninyo ngayon at dati? May usok, alikabok, kemikal o mabigat na buhat po ba?', 'What is your work, now and before? Any smoke, dust, chemicals or heavy lifting?'),
  q('x.smoke', 'smoking', 'Naninigarilyo o nagve-vape po ba kayo?', 'Do you smoke or vape?', 'one', ['Never|hindi kailanman', 'Former|tumigil na', 'Current|oo', 'Vape only|vape lang']),
  ...(c.has('x.smoke', 'Former') || c.has('x.smoke', 'Current') ? [q('x.sticks', 'sticks per day', 'Ilang stick po sa isang araw?', 'How many sticks a day?', 'num', null, {from: 'smoking'}), q('x.smyrs', 'years of smoking', 'Ilang taon na po, o ilang taon bago tumigil?', 'For how many years?', 'num', null, {from: 'smoking'})] : []),
  ...(c.has('x.smoke', 'Former') ? [q('x.smquit', 'when smoking stopped', 'Kailan po kayo tumigil?', 'When did you stop?', 'text', null, {from: 'former smoker'})] : []),
  q('x.alcohol', 'alcohol intake', 'Umiinom po ba kayo ng alak?', 'Do you drink alcohol?', 'one', ['Never|hindi kailanman', 'Former|tumigil na', 'Occasional|paminsan-minsan', 'Regular|madalas']),
  ...(c.answered('x.alcohol') && !c.has('x.alcohol', 'Never') ? [q('x.alcamt', 'type, amount and frequency', 'Ano po ang iniinom, gaano karami at gaano kadalas? Ilang taon na?', 'What do you drink, how much, how often and for how many years?', 'text', null, {from: 'alcohol'})] : []),
  ...(c.has('x.alcohol', 'Regular') ? [q('x.cage', 'CAGE answers', 'Naisip na po ba ninyong magbawas? Naiinis kapag pinupuna? Nakokonsensya? Umiinom pagkagising?', 'Have you felt you should cut down, been annoyed by criticism, felt guilty, or had an eye-opener?', 'many', ['None|wala', 'Cut down', 'Annoyed', 'Guilty', 'Eye-opener'], {from: 'regular alcohol', why: 'Two or more suggest an alcohol use problem.'})] : []),
  q('x.caff', 'coffee, tea and energy drinks', 'Ilang tasa po ng kape, tsaa o energy drink sa isang araw?', 'How many cups of coffee, tea or energy drinks a day?'),
  q('x.diet', 'diet', 'Ano po ang karaniwan ninyong kinakain? Ilang beses sa isang araw? Mahilig po ba sa maalat, matamis o mamantika?', 'What do you usually eat, and how many meals a day? Salty, sweet or oily food?'),
  q('x.sleep', 'sleep', 'Ilang oras po kayo natutulog? Tuloy-tuloy po ba?', 'How many hours do you sleep? Is it unbroken?'),
  q('x.exer', 'exercise', 'Nag-eehersisyo po ba kayo? Ano at gaano kadalas?', 'Do you exercise? What kind and how often?'),
  q('x.home', 'home and household', 'Sino-sino po ang kasama ninyo sa bahay? Ilang kwarto, at anong klase ng bahay?', 'Who lives with you? How many rooms, and what kind of house?', 'text', null, {why: 'Crowding matters for TB and other infections.'}),
  q('x.area', 'neighborhood', 'Kumusta po ang lugar ninyo? Siksikan, binabaha, mausok o malapit sa kanal?', 'What is your area like? Crowded, flood-prone, smoky or near a canal?'),
  q('x.water', 'water, toilet and garbage', 'Saan po galing ang inuming tubig? May sariling CR po ba? Paano itinatapon ang basura?', 'Where does your drinking water come from? Do you have your own toilet? How is garbage collected?'),
  q('x.support', 'support and cost of care', 'Sino po ang tumutulong sa inyo sa pagpapagamot? May PhilHealth po ba kayo?', 'Who helps you with your care? Do you have PhilHealth?')];
const PRIVATE = c => [
  yn('x.drugs', 'illicit drug use', 'Nakagamit na po ba kayo ng ipinagbabawal na gamot?', 'Have you ever used illegal drugs?', {fu: [q('d', 'details', 'Alin po, gaano kadalas at kailan ang huli? May itinurok po ba?', 'Which, how often, and when was the last time? Any injected?')]}),
  q('x.sex', 'sexual activity', 'Aktibo po ba kayo sa pakikipagtalik?', 'Are you sexually active?', 'one', ['Never|hindi kailanman', 'Not currently|hindi sa ngayon', 'Yes|oo', 'Declined to answer|ayaw sagutin']),
  ...(c.has('x.sex', 'Yes') || c.has('x.sex', 'Not currently') ? [q('x.partners', 'partners', 'Ilan po ang naging partner ninyo nitong nakaraang taon? Lalaki, babae o pareho?', 'How many partners in the past year? Men, women or both?', 'text', null, {from: 'sexual activity'}), q('x.prot', 'protection used', 'Gumagamit po ba kayo ng condom o ibang proteksyon?', 'Do you use condoms or other protection?', 'one', ['Always|lagi', 'Sometimes|minsan', 'Never|hindi'], {from: 'sexual activity'}), yn('x.sti', 'previous sexually transmitted infection', 'Nagkaroon na po ba kayo ng sakit na nakuha sa pakikipagtalik?', 'Have you ever had a sexually transmitted infection?', {from: 'sexual activity', fu: [q('d', 'details', 'Ano po, at nagamot po ba?', 'Which, and was it treated?')]})] : [])];

/* ---------- Words that surface a symptom from what the patient says ---------- */
const SAID = {fever: /lagnat|sinat|fever/, chills: /ginaw|nangangatog|chills/, sweating: /pawis|sweat/, wtloss: /pumayat|namayat|timbang|lost weight|weight loss/, fatigue: /pagod|tired|fatigue/, rash: /pantal|butlig|rash/, itch: /makati|nangangati|itch/, vision: /malabo|lumabo|blur|vision/, colds: /sipon|colds|runny/, sorethroat: /lalamunan|throat/, dysphagia: /lumunok|swallow/, neckmass: /bukol.*leeg|leeg.*bukol|neck (mass|lump)/, cough: /\bubo\b|inuubo|umuubo|cough/, sputum: /plema|phlegm|sputum/, hemoptysis: /(ubo|plema|cough).*(dugo|blood)|(dugo|blood).*(ubo|plema|cough)/, dyspnea: /hingal|huminga|paghinga|hinahapo|\bhapo\b|breath/, chestpain: /dibdib|chest/, palp: /kabog|palpit|tibok|racing/, syncope: /himatay|hinimatay|walan ng malay|faint|passed out/, orthopnea: /nakahiga.*(hinga|hingal)|\bunan\b|lying down/, vomiting: /suka|vomit/, anorexia: /walang? (na )?(po )?(akong )?gana|walang gana|nawalan.*gana|appetite/, abdpain: /tiyan|tyan|sikmura|puson|stomach|abdom|belly/, jaundice: /nilaw|yellow/, diarrhea: /pagtatae|nagtatae|nagtae|\blbm\b|diarr|loose/, constipation: /matigas.*dumi|hindi makadumi|constipat/, melena: /itim.*dumi|dumi.*itim|black stool/, hematochezia: /dugo.*(dumi|tae)|(dumi|tae).*dugo|blood.*stool/, dysuria: /(masakit|mahapdi).*ihi|ihi.*(masakit|mahapdi)|burning.*urin|dysuria/, hematuria: /dugo.*ihi|ihi.*dugo|blood.*urin/, retention: /hindi makaihi|can.t (urinate|pee)/, palp: /kabog|palpit|tibok|racing/, incont: /naihi|nadumi|incontinen/, lump: /bukol|lump/, neckstiff: /matigas.*leeg|stiff neck/, tremor: /nanginginig ang kamay|tremor/, sorethroat: /lalamunan|throat/, oliguria: /(konti|kaunti|kumonti).*ihi/, edema: /manas|namamaga|swell|swollen/, bruise: /pasa\b|bruis/, headache: /\bulo\b|headache/, dizzy: /hilo|dizz/, seizure: /kombulsyon|seizure/, focal: /nanghina.*(braso|binti|side|katawan)|hindi maigalaw|one side/, numb: /manhid|numb|tingl/, jointpain: /kasukasuan|tuhod|joint|knee/, backpain: /likod|back pain/, insomnia: /hindi makatulog|puyat|can.t sleep|insomnia/, lowmood: /malungkot|lungkot|depress|hopeless/, vagbleed: /spotting|dinudugo.*(regla|pwerta)/};
