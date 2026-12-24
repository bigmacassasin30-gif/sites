// Chief complaints, part 1. Plain text on purpose, so questions are easy to edit.
//   own: one question per line:  id | name in the write-up | Filipino | English | answer | why it matters
//        answer is y (yes/no), t (written), n (number), or choices like  Sudden=biglaan; Gradual=unti-unti
//   ask: one symptom per line:   symptom | why it matters
//   A ! after the id marks a red flag. Every question also gets a write-in box in the app.
'use strict';
const RAW = {
chest: {t: 'Chest pain', n: 'chest pain', f: 'sakit ng dibdib', kw: /chest|dibdib|angina/, self: 'chestpain', pain: 1,
ch: 'Pressure or heaviness=mabigat, parang dinadaganan; Squeezing or tightness=naninikip; Sharp or stabbing=parang tinutusok; Tearing or ripping=parang napupunit; Burning=mahapdi; Dull ache=nangangalay',
loc: 'Behind the breastbone=gitna ng dibdib; Left chest=kaliwa; Right chest=kanan; Epigastric=sikmura; Back=likod',
rad: 'Left arm=kaliwang braso; Right arm=kanang braso; Both arms=parehong braso; Jaw or neck=panga o leeg; Back=likod; Shoulder=balikat; Epigastrium=sikmura',
mods: 'Walking or climbing stairs=paglalakad o pag-akyat; Rest=pahinga; Emotional stress=galit o kaba; Deep breathing or coughing=paghinga nang malalim o pag-ubo; Lying flat=paghiga; Leaning forward=pagyuko paharap; Pressing on the chest=pagdiin sa dibdib; Moving the arms or trunk=paggalaw ng braso o katawan; Eating=pagkain; Swallowing=paglunok; Nitroglycerin or isosorbide=gamot sa ilalim ng dila; Antacid=gamot sa sikmura',
own: `
dur! | length of each episode | Gaano po katagal ang bawat pagsakit? | How long does each episode last? | Seconds=ilang segundo; Under 20 minutes=wala pang 20 minuto; 20 minutes or longer=20 minuto o higit pa; Constant for hours or days=ilang oras o araw na | Prolonged pain at rest raises concern for acute coronary syndrome. Pain lasting only seconds makes it less likely.
rest! | chest pain at rest | Sumasakit po ba kahit nakapahinga o natutulog kayo? | Does it hurt even at rest or during sleep? | y | Suggests unstable angina or infarction.
cres! | pain with less effort than before | Mas madali na po ba itong lumabas ngayon, kahit kaunting pagod lang? | Does it now come on with less effort than before? | y | A worsening pattern suggests unstable angina.
effort | effort that brings on the pain | Gaano po kalayo ang nalalakad, o ilang palapag ang naaakyat, bago sumakit? | How far can you walk, or how many floors can you climb, before it hurts? | t | Grades angina and gives you a baseline.
stop | time to relief after resting | Kapag nagpahinga po kayo, ilang minuto bago mawala? | When you rest, how many minutes until it goes away? | t | Angina usually eases within minutes of rest.
ntg | nitrate use and response | Naglagay po ba kayo ng gamot sa ilalim ng dila? Ilan, at gaano kabilis umepekto? | Did you take a tablet under the tongue? How many, and how fast did it work? | t | Record the response, but relief does not prove the pain is cardiac.
same! | similarity to a previous heart attack or angina | Kapareho po ba ito ng dati ninyong atake o sakit sa puso? | Is it the same as a previous heart attack or angina? | y | Similarity to earlier ischemia raises the likelihood.
pde! | use of erectile dysfunction medicine in the past 2 days | Uminom po ba kayo ng sildenafil o katulad na gamot nitong huling dalawang araw? | Have you taken sildenafil or a similar medicine in the past two days? | y | Nitrates can then cause dangerous hypotension.
immob! | recent immobility, long travel, surgery or hormone use | Kamakailan po ba, matagal kayong nakahiga, bumiyahe nang mahaba, naoperahan o uminom ng pills? | Recently, have you been bedridden, traveled long, had surgery or used hormonal pills? | y | Risk factors for pulmonary embolism.
strain | recent chest injury or heavy lifting | Nagbuhat po ba kayo ng mabigat o natamaan sa dibdib? | Did you lift something heavy or hit your chest? | y | Supports a musculoskeletal cause, but does not exclude a cardiac one.
retch! | forceful vomiting before the pain | Nagsuka po ba kayo nang malakas bago sumakit? | Did you vomit forcefully before the pain? | y | Raises concern for esophageal rupture.
zoster | burning skin pain or blisters over the chest | May mahapdi po ba sa balat o mga butlig sa isang side ng dibdib? | Any burning skin pain or blisters on one side of the chest? | y | Suggests shingles.`,
ask: `
sweating! | Cold sweats raise concern for acute coronary syndrome.
dyspnea! | Points to cardiac or pulmonary causes, including embolism.
syncope! | Suggests arrhythmia, aortic stenosis, massive embolism or dissection.
palp! | Suggests arrhythmia.
nausea! | Often accompanies infarction, especially in women, older patients and patients with diabetes.
focal! | With chest pain, suggests aortic dissection.
backpain! | With tearing pain, suggests aortic dissection.
hemoptysis! | Consider embolism, TB or malignancy.
calfpain! | A painful, swollen calf suggests deep vein thrombosis.
melena! | Anemia from bleeding can trigger ischemia.
vomiting | Often accompanies infarction.
pleuritic | Suggests pleurisy, pneumonia, embolism or pericarditis.
cough | Points to a lung cause.
fever | Suggests pneumonia, pericarditis or myocarditis.
exdyspnea | Can be the main symptom of ischemia.
orthopnea | Suggests heart failure.
pnd | Suggests heart failure.
edema | Suggests heart failure, or DVT if one-sided.
dizzy | Suggests low output or arrhythmia.
heartburn | Suggests reflux.
dysphagia | Suggests an esophageal cause.
abdpain | Biliary, pancreatic and ulcer disease can be felt in the chest.
anxiety | Panic attacks can cause chest pain. Exclude dangerous causes first.`,
risk: 'i.htn i.dm i.chol i.heart i.stroke i.kidney x.smoke f.heart f.sudden m.meds m.nsaid'},

dysp: {t: 'Difficulty breathing', n: 'dyspnea', f: 'hirap sa paghinga', kw: /dyspn|breath|\bsob\b|hingal|huminga|paghinga|hinahapo/, self: 'dyspnea',
ch: 'Cannot get enough air=kulang sa hangin; Chest tightness=naninikip; Effort to breathe=mabigat huminga; Fast or shallow breathing=mabilis o mababaw; Choking or suffocating=parang nalulunod',
mods: 'Walking on level ground=paglalakad sa patag; Climbing stairs=pag-akyat ng hagdan; Rest=pahinga; Lying flat=paghiga; Sitting up=pag-upo; Dust, smoke or strong smells=alikabok, usok o amoy; Cold air=malamig na hangin; Being at work=kapag nasa trabaho; Eating=pagkain; Inhaler or nebulizer=inhaler o nebulizer; Oxygen=oxygen; Diuretics=gamot na pampaihi',
own: `
level! | activity that triggers it | Anong gawain po ang nakakahingal sa inyo ngayon? | What activity makes you breathless now? | Only strenuous exercise=mabigat na ehersisyo; Hurrying or climbing stairs=pagmamadali o pag-akyat; Walking on level ground=paglalakad sa patag; Dressing or bathing=pagbibihis o paliligo; At rest=kahit nakapahinga | Grades severity. Dyspnea at rest is an emergency.
before | exercise tolerance before the illness | Dati po, gaano kalayo o ilang palapag ang kaya ninyo nang hindi hinihingal? | Before this, how far or how many floors could you manage? | t | The change from baseline matters more than the level itself.
talk! | inability to finish a sentence | Napuputol po ba ang pagsasalita ninyo dahil sa hingal? | Do you have to stop mid-sentence to breathe? | y | Marks a severe attack.
pillow! | pillows used to sleep | Ilang unan po ang gamit ninyo sa pagtulog? Ilan dati? | How many pillows do you sleep on now, and how many before? | t | More pillows than before suggests heart failure.
choke! | choking or inhaling something before onset | Nabulunan po ba kayo o may nalanghap bago nito? | Did you choke or inhale something before it started? | y | Foreign body, aspiration or toxic inhalation.
allergen! | new food, medicine or insect bite before onset | May bago po ba kayong nakain, nainom, o kagat ng insekto bago nito? | Any new food, medicine or insect bite before it started? | y | Anaphylaxis can begin with breathlessness.
immob! | recent immobility, long travel, surgery or hormone use | Kamakailan po ba, matagal kayong nakahiga, bumiyahe nang mahaba, naoperahan o uminom ng pills? | Recently, have you been bedridden, traveled long, had surgery or used hormonal pills? | y | Risk factors for pulmonary embolism.
salt! | missed dialysis, or a lot of salt or fluid | May nakaligtaan po ba kayong dialysis, o naparami sa maalat o tubig? | Have you missed dialysis, or taken a lot of salt or fluid? | y | Common triggers of fluid overload.
inh | inhaler use | Gumagamit po ba kayo ng inhaler? Alin, ilang puff at gaano kadalas nitong linggo? | Do you use an inhaler? Which, how many puffs, and how often this week? | t | Rising reliever use shows poor control.`,
ask: `
chestpain! | Consider acute coronary syndrome, embolism, pneumothorax or pneumonia.
orthopnea! | Suggests left-sided heart failure.
pnd! | Suggests heart failure.
edema! | Heart failure or kidney disease. One-sided swelling suggests DVT.
calfpain! | Raises concern for embolism.
hemoptysis! | Consider TB, embolism or malignancy.
syncope! | Suggests a severe cardiac cause or embolism.
cyanosis! | Suggests severe hypoxemia.
confusion! | Suggests hypoxia or high carbon dioxide.
fever! | Suggests pneumonia.
melena! | Bleeding can cause anemia.
oliguria! | Suggests kidney disease with fluid overload.
focal! | Limb weakness suggests a neuromuscular cause.
wheeze | Suggests asthma or COPD.
cough | Suggests airway or lung disease.
sputum | Color and amount separate infection from edema.
pleuritic | Suggests pleurisy, pneumonia, pneumothorax or embolism.
palp | Suggests arrhythmia or anemia.
pallor | Suggests anemia.
distension | Ascites can limit breathing.
dysphagia | Suggests a neuromuscular cause or aspiration.
nightsweat | Suggests TB.
wtloss | Suggests TB or malignancy.
hoarse | Suggests upper airway or mediastinal disease.
anxiety | Consider only after excluding dangerous causes.`,
risk: 'i.asthma i.heart i.htn i.dm i.kidney i.tb i.cancer x.smoke x.job m.allergy m.surg m.meds'},

cough: {t: 'Cough', n: 'cough', f: 'ubo', kw: /cough|\bubo\b|inuubo|umuubo|plema|phlegm|hemopty/, self: 'cough',
ch: 'Dry=tuyo; Productive=may plema; Barking=parang tahol; In long bouts=sunod-sunod; Whooping=may huni pagkahinga; Throat-clearing=parang may bara',
mods: 'Lying flat=paghiga; Night=gabi; Early morning=madaling-araw; Exercise=pagod; Cold air=malamig na hangin; Dust, smoke or strong smells=alikabok, usok o amoy; Talking or laughing=pagsasalita o pagtawa; Eating or drinking=pagkain o pag-inom; Being at work=kapag nasa trabaho; Cough medicine=gamot sa ubo; Inhaler or nebulizer=inhaler o nebulizer',
own: `
wk! | cough lasting two weeks or more | Dalawang linggo na po ba o higit pa ang ubo? | Has the cough lasted two weeks or more? | y | Two weeks or more is presumptive TB under DOH rules.
base | long-standing cough before this | May dati na po ba kayong ubo bago ito? Ano ang nag-iba? | Did you already have a cough before this? What changed? | t | A changed smoker’s cough can signal malignancy or infection.
phl! | sputum color, thickness and smell | Ano po ang kulay, lapot at amoy ng plema? Nag-iba po ba? | What are the color, thickness and smell of the phlegm? Has it changed? | t | Foul smell suggests anaerobic infection or abscess. Pink froth suggests pulmonary edema.
vol | sputum amount per day | Gaano po karaming plema sa isang araw, sa kutsara o tasa? | How much phlegm a day, in spoons or cups? | t | Large daily amounts suggest bronchiectasis or abscess.
pv | vomiting after coughing | Nasusuka po ba kayo pagkatapos umubo nang sunod-sunod? | Do you vomit after long bouts of coughing? | y | Suggests pertussis.
chok! | coughing or choking when eating or drinking | Nauubo o nabubulunan po ba kayo kapag kumakain o umiinom? | Do you cough or choke when you eat or drink? | y | Suggests aspiration.
acei | use of an ACE inhibitor | Umiinom po ba kayo ng gamot sa altapresyon na nagtatapos sa “-pril”, tulad ng enalapril o captopril? | Do you take a blood pressure medicine ending in “-pril”? | y | ACE inhibitors cause a dry cough.
tbtx! | previous TB treatment | Nagamot na po ba kayo sa TB? Kailan, ilang buwan, at natapos ba? | Have you been treated for TB? When, for how long, and did you finish? | t | Unfinished or repeated treatment raises concern for drug resistance.
xray | previous chest X-ray or sputum test | Nagpa-X-ray o nagpasuri na po ba kayo ng plema? Ano ang resulta? | Have you had a chest X-ray or sputum test? What was the result? | t | Comparison with old films is very useful.`,
ask: `
hemoptysis! | Consider TB, bronchiectasis or malignancy.
nightsweat! | Two weeks or more suggests TB.
wtloss! | Suggests TB or malignancy.
fever! | Suggests infection. Two weeks or more suggests TB.
tbexp! | Exposure at home raises the chance of TB.
dyspnea! | Suggests pneumonia, asthma, COPD or heart failure.
chestpain! | Suggests pneumonia, pleurisy or embolism.
confusion! | In pneumonia, a sign of severity.
hoarse! | If persistent, consider a laryngeal or mediastinal mass.
pleuritic | Suggests pneumonia or pleurisy.
chills | Suggests bacterial pneumonia.
wheeze | Suggests asthma or COPD.
colds | Suggests a viral infection or postnasal drip.
sorethroat | Suggests an upper respiratory infection.
nasalobs | Suggests rhinitis or sinusitis.
anosmia | Suggests a viral cause, including COVID-19.
heartburn | Reflux is a common cause of chronic cough.
orthopnea | Suggests heart failure.
pnd | Suggests heart failure.
edema | Suggests heart failure.
anorexia | Common in TB and malignancy.
lump | Lymph nodes suggest TB or malignancy.
diarrhea | Can accompany atypical pneumonia or HIV-related infection.`,
risk: 'i.tb i.asthma i.dm i.hiv i.heart i.cancer x.smoke x.job x.home v.pneumo v.flu v.covid m.allergy m.meds'},

fever: {t: 'Fever', n: 'fever', f: 'lagnat', kw: /fever|lagnat|febrile|sinat/, self: 'fever',
ch: 'Continuous high=tuloy-tuloy na mataas; Intermittent=nawawala at bumabalik; Rising day by day=pataas araw-araw; Low-grade in the afternoon=sinat sa hapon; Went away, then returned=nawala tapos bumalik',
mods: 'Paracetamol=paracetamol; Tepid sponge bath=punas; Night=gabi; Rest=pahinga; Antibiotics=antibiotic',
own: `
day! | day of illness today | Pang-ilang araw na po ng lagnat ngayon? | What day of fever is this? | n | In dengue, the critical phase usually falls on days 3 to 8.
max | highest temperature | Ano po ang pinakamataas na temperatura, at paano sinukat? | What was the highest temperature, and how was it taken? | t | Note if it was only felt by touch.
last! | last fever | Kailan po ang huling lagnat? Ilang oras na po kayong walang lagnat nang walang gamot? | When was the last fever? How many hours have you been fever-free without medicine? | t | In dengue, danger starts as the fever goes down.
daily | daily temperature record | Araw-araw po, gaano kataas ang lagnat mula umpisa hanggang ngayon? | Day by day, how high was the fever from the start until now? | t | The day-by-day pattern helps separate causes.
rigor! | shaking chills | Nanginginig po ba ang buong katawan ninyo kahit nakakumot? | Does your whole body shake even under a blanket? | y | Suggests bacteremia, malaria or pyelonephritis.
retro | pain behind the eyes | Masakit po ba ang likod ng mata ninyo? | Is there pain behind your eyes? | y | Common in dengue.
calf! | calf muscle pain | Masakit po ba ang mga binti ninyo, lalo na kapag pinisil? | Do your calves hurt, especially when squeezed? | y | Suggests leptospirosis.
vomn! | vomiting three times in an hour or four times in six hours | Nagsuka po ba kayo nang tatlong beses sa loob ng isang oras, o apat na beses sa loob ng anim na oras? | Have you vomited three times within an hour, or four times within six hours? | y | Counts as persistent vomiting, a dengue warning sign.
stand! | lightheadedness on standing | Nahihilo o nagdidilim po ba ang paningin kapag tumatayo? | Do you feel faint when you stand? | y | Suggests low volume or early shock.
cold! | cold or clammy hands and feet | Malamig o mamasa-masa po ba ang kamay at paa ninyo? | Are your hands and feet cold or clammy? | y | Suggests shock.
dengue | dengue cases at home or nearby | May nagka-dengue po ba sa bahay, trabaho o lugar ninyo? | Has anyone at home, work or nearby had dengue? | y | Local transmission makes dengue more likely.
dprev! | previous dengue | Nagka-dengue na po ba kayo dati? | Have you had dengue before? | y | A second infection carries a higher risk of severe disease.
line! | catheter, IV line, wound or recent procedure | May catheter, swero, sugat o bagong operasyon po ba kayo? | Do you have a catheter, IV line, wound or recent operation? | y | Common sources of infection.
nsd! | use of aspirin, ibuprofen or mefenamic acid | Uminom po ba kayo ng aspirin, ibuprofen o mefenamic acid? | Have you taken aspirin, ibuprofen or mefenamic acid? | y | These raise bleeding risk in dengue.`,
ask: `
abdpain! | Severe abdominal pain is a dengue warning sign. It also occurs in typhoid.
vomiting! | Persistent vomiting is a dengue warning sign.
gumbleed! | Mucosal bleeding is a dengue warning sign.
epistaxis! | Mucosal bleeding is a dengue warning sign.
melena! | Bleeding suggests severe dengue or typhoid complications.
vagbleed! | Heavy or unexpected bleeding is a dengue warning sign.
confusion! | Suggests severe dengue, sepsis or meningitis.
neckstiff! | Suggests meningitis.
seizure! | Suggests a central nervous system infection.
dyspnea! | Suggests pneumonia, sepsis or fluid leakage.
oliguria! | Suggests dehydration, shock or leptospirosis with kidney injury.
jaundice! | Suggests leptospirosis, hepatitis or cholangitis.
bruise! | Suggests low platelets.
headache | With neck stiffness, think of meningitis.
photophobia | Suggests meningeal irritation.
rash | Timing and type help identify dengue, measles or drug reactions.
myalgia | Suggests dengue, influenza or leptospirosis.
jointpain | Suggests chikungunya or rheumatic disease.
eyered | Red eyes without discharge suggest leptospirosis.
cough | Points to a respiratory source.
colds | Points to a respiratory source.
sorethroat | Points to a throat source.
otalgia | Points to an ear source.
tooth | A dental abscess can be a hidden source.
dysuria | Points to a urinary source.
flank | Suggests pyelonephritis.
diarrhea | Points to an enteric source.
constipation | Can occur early in typhoid.
vagdc | Points to a pelvic source.
limbulcer | Points to a skin source.
lump | Lymph nodes suggest TB, lymphoma or HIV.
nightsweat | Suggests TB or lymphoma.
wtloss | Suggests TB, malignancy or HIV.`,
risk: 'x.water x.home x.area m.meds i.dm i.hiv i.cancer i.heart v.flu v.covid m.surg m.trans m.allergy', exp: 'flood travel sick animal'},

abd: {t: 'Abdominal pain', n: 'abdominal pain', f: 'sakit ng tiyan', kw: /abd|stomach|t[iy]+an|sikmura|puson|epigast|belly/, self: 'abdpain', pain: 1,
ch: 'Cramping or colicky=humihilab; Burning=mahapdi; Sharp or stabbing=parang tinutusok; Dull or aching=nangangalay; Gnawing=parang kinakagat; Tearing=parang napupunit; Bloated or full=parang puno',
loc: 'Epigastric=sikmura; Right upper quadrant=kanan, itaas; Left upper quadrant=kaliwa, itaas; Around the navel=paligid ng pusod; Right lower quadrant=kanan, ibaba; Left lower quadrant=kaliwa, ibaba; Suprapubic=puson; Flank=tagiliran; Diffuse=buong tiyan',
rad: 'Back=likod; Right shoulder or scapula=kanang balikat; Left shoulder=kaliwang balikat; Groin or genitals=singit o ari; Chest=dibdib',
mods: 'Movement, walking or bumps in the road=paggalaw o lubak; Coughing or sneezing=pag-ubo o pagbahing; Lying still=paghiga nang hindi gumagalaw; Leaning forward=pagyuko paharap; Eating=pagkain; Fatty food=matatabang pagkain; Spicy or sour food, coffee=maanghang, maasim o kape; Milk or dairy=gatas; Empty stomach=gutom; Alcohol=alak; Passing stool or gas=pagdumi o pag-utot; Vomiting=pagsusuka; Urinating=pag-ihi; Menstruation=regla; Antacid=gamot sa sikmura; Pain reliever=gamot sa sakit',
own: `
mig! | site at onset and movement of the pain | Dito na po ba nagsimula ang sakit, o lumipat mula sa ibang bahagi? | Did the pain start here, or move from somewhere else? | t | Pain moving from the navel to the right lower quadrant suggests appendicitis.
first! | pain or vomiting first | Alin po ang nauna, ang sakit o ang pagsusuka? | Which came first, the pain or the vomiting? | Pain first=sakit; Vomiting first=pagsusuka; No vomiting=hindi nagsuka | In surgical causes, pain usually comes before vomiting.
still! | lying still or restless | Kapag sumasakit po, mas gusto ninyong hindi gumalaw, o hindi kayo mapakali? | When it hurts, do you prefer to lie still, or can you not keep still? | Lies still=hindi gumagalaw; Restless=hindi mapakali; Neither=wala sa dalawa | Lying still suggests peritonitis. Restlessness suggests colic.
flatus! | last stool and last gas passed | Kailan po ang huling pagdumi? Kailan ang huling pag-utot? | When did you last pass stool? When did you last pass gas? | t | No stool or gas suggests obstruction.
stool! | stool color, form and blood | Ano po ang kulay at itsura ng huling dumi? May dugo o uhog po ba? | What did your last stool look like? Any blood or mucus? | t | Black, bloody or pale stools each point to a different cause.
mealt | time between meals and pain | Gaano po katagal pagkatapos kumain bago sumakit? | How long after eating does it hurt? | t | Helps separate ulcer, biliary and mesenteric causes.
food | food eaten before onset | Ano po ang huling kinain bago sumakit? May iba pa po bang sumakit ang tiyan? | What did you eat before it started? Did anyone else get sick? | t | Checks food-borne illness and biliary triggers.
fatty | bloating or pain after fatty meals in the past | Dati po ba, kinakabagan o sumasakit ang tiyan ninyo pagkatapos ng matatabang pagkain? | In the past, did fatty meals cause bloating or pain? | y | Suggests gallbladder disease.
inj! | abdominal injury | Natamaan o naaksidente po ba kayo sa tiyan nitong mga nakaraang araw? | Have you had any injury to your abdomen in recent days? | y | Splenic or liver injury can present late.
npo! | last food and drink | Kailan po kayo huling kumain at uminom, at ano iyon? | When did you last eat and drink, and what was it? | t | Needed if surgery is possible.
af! | irregular heartbeat or clotting problem | Nasabihan na po ba kayong irregular ang tibok ng puso, o may pamumuo ng dugo? | Have you been told you have an irregular heartbeat or a clotting problem? | y | Severe pain with few signs suggests mesenteric ischemia.`,
ask: `
vomiting! | Content helps locate an obstruction.
fever! | Suggests infection, perforation or cholangitis.
obstipation! | Suggests complete bowel obstruction.
distension! | Suggests obstruction or ascites.
hematemesis! | Suggests upper GI bleeding.
melena! | Suggests upper GI bleeding.
hematochezia! | Consider colitis, ischemia or malignancy.
jaundice! | With fever and right upper quadrant pain, think of cholangitis.
syncope! | Suggests bleeding, such as ruptured ectopic pregnancy or aneurysm.
chestpain! | Inferior infarction can present as epigastric pain.
dyspnea! | Pneumonia and heart disease can cause abdominal pain.
vagbleed! | With a missed period, think of ectopic pregnancy.
genpain! | Testicular torsion can present as lower abdominal pain.
hernia! | Suggests an incarcerated hernia.
retention! | A full bladder can cause severe lower abdominal pain.
bowelchange! | Suggests colorectal disease.
anorexia | Its absence makes appendicitis less likely.
nausea | Common but nonspecific.
chills | Suggests cholangitis, abscess or pyelonephritis.
diarrhea | Suggests gastroenteritis or colitis.
constipation | Consider obstruction or fecal loading.
acholic | Suggests biliary obstruction.
darkurine | Suggests biliary obstruction or hepatitis.
heartburn | Suggests reflux or peptic disease.
indigestion | Early fullness suggests gastric disease.
dysuria | Suggests urinary infection.
hematuria | Suggests a stone.
flank | Suggests a stone or pyelonephritis.
vagdc | Suggests pelvic inflammatory disease.
dysmen | Suggests endometriosis.
polyuria | With thirst, suggests diabetic ketoacidosis.
wtloss | Suggests malignancy or TB.`,
risk: 'o.lmp o.missed m.surg m.nsaid m.meds x.alcohol i.ulcer i.stones i.liver i.dm i.heart i.cancer f.cancer'},

head: {t: 'Headache', n: 'headache', f: 'sakit ng ulo', kw: /headache|migraine|\bulo\b/, self: 'headache', pain: 1,
ch: 'Throbbing=pumipintig; Pressing or tight=parang pinipisil; Sharp or stabbing=parang tinutusok; Explosive=parang sumabog; Electric shock-like=parang kinukuryente; Heavy=mabigat',
loc: 'Whole head=buong ulo; One side=isang side; Alternating sides=palipat-lipat; Forehead=noo; Temples=sentido; Back of the head or nape=batok; Around one eye=paligid ng mata',
rad: 'Neck=leeg; Shoulders=balikat; Face or jaw=mukha o panga; Eye=mata',
mods: 'Light=liwanag; Noise or smells=ingay o amoy; Physical activity=paggalaw o pagod; Coughing, sneezing or straining=pag-ubo, pagbahing o pag-ire; Lying flat=paghiga; Standing up=pagtayo; Bending forward=pagyuko; Lack of sleep=puyat; Skipping meals=hindi pagkain; Stress=stress; Chocolate, cheese, alcohol or coffee=tsokolate, keso, alak o kape; Menstruation=regla; Chewing or touching the face=pagnguya o paghawak sa mukha; Sleep or a dark room=tulog o madilim na kwarto; Pain reliever=gamot sa sakit',
own: `
peak! | time to peak | Gaano po kabilis umabot sa pinakamasakit? | How quickly did it reach its worst? | Within one minute=wala pang isang minuto; Minutes to an hour=ilang minuto hanggang isang oras; Hours or days=ilang oras o araw | Peaking within a minute is treated as subarachnoid hemorrhage until ruled out.
worst! | worst headache of life | Ito po ba ang pinakamatinding sakit ng ulo na naranasan ninyo? | Is this the worst headache of your life? | y | Raises concern for subarachnoid hemorrhage.
new! | new or changed headache pattern | Bago po ba ito, o iba sa karaniwang sakit ng ulo ninyo? Paano nag-iba? | Is this new, or different from your usual headaches? How? | y | New onset at an older age or a changed pattern needs a search for a secondary cause.
pr! | steadily worsening headache | Palala po ba nang palala araw-araw o linggo-linggo? | Is it getting steadily worse day by day or week by week? | y | Suggests a mass or subdural hematoma.
posit! | headache that changes with position | Nagbabago po ba ang sakit kapag tumayo o humiga? | Does it change when you stand or lie down? | y | Suggests high or low intracranial pressure.
strain! | headache brought on by coughing, straining or exertion | Lumalabas po ba kapag umuubo, umiire o nag-eehersisyo? | Does coughing, straining or exercise bring it on? | y | Needs a search for a structural or vascular cause.
preg! | pregnant or recently gave birth | Buntis po ba kayo o bagong panganak? | Are you pregnant, or did you recently give birth? | y | Consider preeclampsia and venous sinus thrombosis.
jaw! | jaw pain on chewing or scalp tenderness | Sumasakit po ba ang panga kapag ngumunguya, o masakit hawakan ang anit? | Does your jaw hurt when chewing, or is your scalp tender? | y | In older patients, suggests giant cell arteritis, which threatens vision.
others! | others at home with headache | May kasama po ba kayo sa bahay na sumasakit din ang ulo? | Does anyone else at home have a headache too? | y | Consider carbon monoxide, especially with a generator or charcoal indoors.
aura | visual or sensory aura | Bago sumakit, may nakikita po ba kayong kumikislap o zigzag, o namamanhid? | Before it starts, do you see flashes or zigzags, or feel numbness? | y | Suggests migraine with aura.
often | headache days per month | Ilang araw po sa isang buwan sumasakit ang ulo ninyo? | How many days a month do you have a headache? | n | 15 or more days a month is chronic headache.
pills! | days of pain reliever use per month | Ilang araw sa isang buwan po kayo umiinom ng gamot sa sakit ng ulo? Alin? | How many days a month do you take headache medicine? Which? | n | Frequent use can cause medication-overuse headache.
bp! | blood pressure during the headache | Nakunan po ba kayo ng BP habang sumasakit? Ilan? | Was your blood pressure taken during the headache? What was it? | t | Very high pressure with neurologic symptoms is an emergency.
glass | eyeglasses and last eye check | Nakasalamin po ba kayo? Kailan huling nagpasuri ng mata? | Do you wear glasses? When was your last eye check? | t | Checks refractive causes.`,
ask: `
neckstiff! | Suggests meningitis or subarachnoid hemorrhage.
fever! | Suggests meningitis, encephalitis or a systemic infection.
confusion! | Suggests an intracranial cause.
focal! | Suggests stroke or a mass.
speech! | Suggests stroke or a mass.
facial! | Suggests stroke or a mass.
numb! | Suggests stroke, a mass or migraine aura.
seizure! | Suggests a structural cause or infection.
syncope! | With sudden headache, suggests hemorrhage.
headtrauma! | Bleeding can be delayed by days or weeks.
vomiting! | Projectile vomiting suggests raised pressure.
vision! | Consider glaucoma, papilledema or giant cell arteritis.
diplopia! | Suggests raised pressure or a cranial nerve lesion.
eyepain! | A red, painful eye suggests acute glaucoma.
eyered! | With one-sided pain, consider glaucoma or cluster headache.
wtloss! | Suggests malignancy or giant cell arteritis.
rash! | With fever, consider meningococcal disease or dengue.
photophobia | Suggests migraine or meningeal irritation.
nausea | Common in migraine.
tearing | With one-sided pain, suggests cluster headache.
nasalobs | Suggests sinusitis or cluster headache.
colds | Suggests sinusitis.
tooth | Dental disease can refer pain to the head.
otalgia | Ear disease can refer pain to the head.
dizzy | Consider vestibular migraine or a posterior fossa lesion.
hearing | Consider a posterior fossa lesion.
insomnia | A common trigger.
lowmood | Often accompanies chronic headache.`,
risk: 'i.htn i.stroke i.cancer i.hiv i.blood f.stroke f.sudden o.lmp o.contra m.meds m.nsaid x.sleep x.caff'},

diar: {t: 'Diarrhea', n: 'diarrhea', f: 'pagtatae', kw: /diarr|\blbm\b|loose|pagtatae|nagtatae|natatae/, self: 'diarrhea',
ch: 'Watery=parang tubig; Rice-water=parang hugas-bigas; With mucus=may uhog; With blood=may dugo; Oily or floating=mamantika o lumulutang; Foul-smelling=sobrang baho; Soft or mushy=malambot',
mods: 'Eating=pagkain; Not eating=hindi pagkain; Milk or dairy=gatas; Fatty food=matatabang pagkain; Stress=stress; Loperamide=loperamide; Oral rehydration=oresol; Antibiotics=antibiotic',
own: `
n! | stools per day | Ilang beses po kayong dumudumi sa isang araw? Ilang beses po dati? | How many stools a day? How many was normal for you? | n | Three or more loose stools in 24 hours counts as diarrhea.
today! | stools in the past 24 hours | Ilang beses na po sa nakaraang 24 oras? Kailan ang huli? | How many in the past 24 hours? When was the last? | t | Shows the current rate of loss.
vol | volume | Gaano po karami bawat dumi? | How much each time? | Large=marami; Small and frequent=kaunti pero madalas | Large volumes suggest the small bowel. Small, frequent stools suggest the colon.
ten | urge to pass stool with nothing coming out | Pakiramdam po ba ninyong nadudumi pa rin pero wala nang lumalabas? | Do you still feel the urge even when nothing comes out? | y | Suggests inflammation of the rectum, as in dysentery.
drink! | inability to tolerate fluids | Nahihirapan po ba kayong uminom, o isinusuka ninyo ang iniinom? | Are you unable to keep fluids down? | y | May need intravenous fluids.
intake! | fluids taken in the past day | Ano at gaano karami po ang nainom ninyo mula kahapon? | What and how much have you drunk since yesterday? | t | Compare intake with losses.
uri! | last urination | Kailan po kayo huling umihi? Marami po ba, at ano ang kulay? | When did you last urinate? How much, and what color? | t | Little or dark urine suggests dehydration.
stand! | lightheadedness on standing | Nahihilo o nagdidilim po ba ang paningin kapag tumatayo? | Do you feel faint when you stand? | y | Suggests volume depletion.
food | food and water before onset | Ano po ang kinain at ininom ninyo sa huling tatlong araw bago nagtae? Saan po galing? | What did you eat and drink in the three days before it started, and from where? | t | Street food, raw seafood and untreated water are common sources.
others | others with the same illness | May kasama po ba kayong nagtae rin? | Has anyone with you had it too? | y | Suggests an outbreak or shared food.
abx! | recent antibiotic use or hospital stay | Uminom po ba kayo ng antibiotic, o naospital, nitong nakaraang tatlong buwan? | Have you taken antibiotics or been in hospital in the past three months? | y | Risk for Clostridioides difficile.
lax | laxatives, metformin, antacids or slimming products | Umiinom po ba kayo ng pampadumi, metformin, antacid o pampapayat? | Do you take laxatives, metformin, antacids or slimming products? | y | Common medicine-related causes.
noct! | nocturnal diarrhea | Nagigising po ba kayo sa gabi para dumumi? | Does it wake you at night? | y | Suggests an organic cause rather than irritable bowel.`,
ask: `
oliguria! | Suggests significant dehydration.
hematochezia! | Suggests dysentery, colitis or malignancy.
fever! | Suggests invasive infection.
abdpain! | Severe pain needs a surgical cause ruled out.
confusion! | Suggests severe dehydration or sepsis.
syncope! | Suggests severe volume loss.
vomiting! | Adds to fluid loss.
wtloss! | Suggests a chronic cause, such as malabsorption, TB or malignancy.
dizzy | Suggests volume depletion.
polydipsia | Suggests dehydration.
cramps | Suggests electrolyte loss, as in cholera.
distension | Consider ileus, low potassium or obstruction with overflow.
constipation | Alternating with diarrhea, consider colorectal disease or overflow.
jointpain | Suggests reactive or bowel-related arthritis.
mouthulcer | Suggests inflammatory bowel disease or HIV.
heatint | Hyperthyroidism causes frequent stools.
palp | Suggests low potassium or hyperthyroidism.
nightsweat | Suggests TB or HIV.`,
risk: 'x.water m.meds m.nsaid i.dm i.hiv i.kidney i.thyroid m.surg f.cancer', exp: 'travel sick food'},

vomit: {t: 'Vomiting', n: 'vomiting', f: 'pagsusuka', kw: /vomit|nausea|suka|naduduwal/, self: 'vomiting',
ch: 'Food just eaten=kakakain lang; Old food=lumang pagkain; Clear fluid=tubig; Yellow or green=dilaw o berde; Coffee-ground=parang giniling na kape; Fresh blood=sariwang dugo; Fecal-smelling=amoy dumi',
mods: 'Eating=pagkain; Empty stomach=gutom; Certain smells=amoy; Moving the head=paggalaw ng ulo; Travel=biyahe; Morning=umaga; Alcohol=alak; Medicine=gamot; Lying flat=paghiga',
own: `
n! | episodes in the past 24 hours | Ilang beses po kayong nagsuka sa nakaraang 24 oras? | How many times in the past 24 hours? | n | Shows the rate of loss.
vol | amount each time | Gaano po karami bawat suka, sa tasa? | How much each time, in cups? | t | Estimates fluid loss.
proj! | projectile vomiting | Malakas po ba ang buga ng suka, kahit hindi nasusuka bago nito? | Is it forceful, even without nausea before it? | y | Suggests raised intracranial pressure or outlet obstruction.
meal! | relation to meals | Gaano po katagal pagkatapos kumain bago magsuka? | How long after eating do you vomit? | t | Vomiting old food hours later suggests gastric outlet obstruction.
drink! | inability to tolerate fluids | Naisusuka po ba ninyo pati tubig? | Do you vomit even water? | y | May need intravenous fluids.
flatus! | last stool and last gas passed | Kailan po ang huling pagdumi at pag-utot? | When did you last pass stool and gas? | t | Checks for obstruction.
uri! | last urination | Kailan po kayo huling umihi, at gaano karami? | When did you last urinate, and how much? | t | Checks for dehydration.
tox! | possible poisoning or overdose | May nainom po ba kayong hindi dapat, o napasobra sa gamot? | Did you swallow anything harmful, or take too much medicine? | y | Ask privately and calmly. If yes, tell your resident at once.
food | food eaten before onset | Ano po ang kinain bago magsuka? May iba pa po bang nagkasakit? | What did you eat before it started? Did anyone else get sick? | t | Checks food-borne illness.`,
ask: `
abdpain! | Pain that comes before vomiting suggests a surgical cause.
obstipation! | Suggests bowel obstruction.
distension! | Suggests bowel obstruction.
hematemesis! | Suggests upper GI bleeding.
headache! | Consider raised intracranial pressure or migraine.
neckstiff! | Suggests meningitis or hemorrhage.
confusion! | Consider a metabolic or intracranial cause.
chestpain! | Inferior infarction can cause vomiting.
headtrauma! | Suggests intracranial bleeding.
oliguria! | Suggests dehydration or kidney failure.
polyuria! | With thirst, suggests diabetic ketoacidosis.
fever! | Suggests infection.
eyepain! | Acute glaucoma can present as vomiting.
wtloss! | Suggests malignancy or chronic obstruction.
diarrhea | Suggests gastroenteritis.
jaundice | Suggests hepatobiliary disease.
dizzy | Spinning suggests a vestibular cause.
hearing | Suggests an inner ear cause.
heartburn | Suggests reflux or ulcer disease.
dysphagia | Suggests esophageal disease.
flank | Suggests a stone or pyelonephritis.
dysuria | Suggests urinary infection.
fatigue | With weight loss, consider adrenal insufficiency.`,
risk: 'o.lmp o.missed i.dm i.kidney i.ulcer i.liver m.meds m.nsaid m.surg x.alcohol', exp: 'food sick'},

gib: {t: 'Bleeding (vomit or stool)', n: 'gastrointestinal bleeding', f: 'pagdurugo', kw: /melena|hemate|hematoch|gi bleed|bloody stool|(black|itim).*(stool|dumi|tae)|(dumi|tae|stool).*(black|itim|dugo|blood)|(dugo|blood).*(suka|dumi|tae|stool|vomit)|(suka|vomit).*(dugo|blood)/,
ch: 'Fresh blood, vomited=sariwang dugo sa suka; Coffee-ground vomit=parang giniling na kape; Black, tarry stool=maitim at malagkit na dumi; Maroon stool=kulay-maroon na dumi; Fresh blood in stool=sariwang dugo sa dumi; Clots=buo-buong dugo',
mods: 'Pain relievers=gamot sa sakit; Alcohol=alak; Straining=pag-ire; Eating=pagkain; Antacid=gamot sa sikmura',
own: `
amt! | amount and number of episodes | Gaano po karami ang dugo, sa kutsara, tasa o tabo, at ilang beses na? | How much blood, in spoons, cups or dippers, and how many times? | t | Estimates severity.
last! | last bleeding episode | Kailan po ang huling pagdurugo? | When was the last bleed? | t | Tells you if bleeding is ongoing.
stand! | lightheadedness on standing | Nahihilo o nagdidilim po ba ang paningin kapag tumatayo? | Do you feel faint when you stand? | y | Suggests major blood loss.
retch | forceful vomiting before the blood | Bago lumabas ang dugo, nagsuka po ba kayo nang paulit-ulit? | Did you retch or vomit repeatedly before the blood? | y | Suggests a Mallory-Weiss tear.
thin! | use of aspirin, clopidogrel or a blood thinner | Umiinom po ba kayo ng aspirin, clopidogrel, warfarin o ibang pampalabnaw ng dugo? | Do you take aspirin, clopidogrel, warfarin or another blood thinner? | y | May need to be held or reversed.
varx! | known varices, cirrhosis or previous endoscopy | Na-endoscopy o nasabihan na po ba kayong may cirrhosis o varices? | Have you had an endoscopy, or been told you have cirrhosis or varices? | y | Variceal bleeding is managed differently.
iron | intake of iron, bismuth or dark food | Umiinom po ba kayo ng iron, o kumain ng dinuguan o maitim na pagkain? | Do you take iron, or did you eat dinuguan or other dark food? | y | Can blacken stool without bleeding.
anal | pain, itching or a lump at the anus | May sakit, kati o bukol po ba sa puwit? | Any pain, itching or lump at the anus? | y | Suggests hemorrhoids or a fissure.
mix | relation of blood to the stool | Nakahalo po ba ang dugo sa dumi, nasa ibabaw, o tumutulo pagkatapos? | Is the blood mixed in the stool, on the surface, or dripping after? | Mixed in=nakahalo; On the surface=nasa ibabaw; Dripping after=tumutulo pagkatapos; Not in the stool=wala sa dumi | Mixed blood suggests a source higher in the colon.
nose | recent nosebleed or bleeding gums | Dumugo po ba ang ilong o gilagid ninyo bago nito? | Did your nose or gums bleed before this? | y | Swallowed blood can mimic GI bleeding.
graft! | previous aortic surgery | Naoperahan na po ba kayo sa malaking ugat sa tiyan? | Have you had surgery on the main artery in your abdomen? | y | Consider an aortoenteric fistula.
bt | blood transfused for this | Nasalinan na po ba kayo ng dugo para dito? Ilang bag? | Have you been transfused for this? How many bags? | t | Shows how severe the loss has been.`,
ask: `
syncope! | Suggests major blood loss.
dizzy! | Suggests volume loss.
chestpain! | Blood loss can cause cardiac ischemia.
dyspnea! | Suggests significant anemia.
confusion! | Suggests shock or hepatic encephalopathy.
hematemesis! | Localizes the bleeding to the upper tract.
melena! | Usually upper GI bleeding.
hematochezia! | Usually lower GI bleeding, or a brisk upper bleed.
jaundice! | Suggests liver disease and varices.
distension! | Ascites suggests cirrhosis.
wtloss! | Suggests malignancy.
bowelchange! | Suggests colorectal malignancy.
dysphagia! | Suggests an esophageal cause.
oliguria! | Suggests poor perfusion.
fever! | Suggests infectious colitis, typhoid or dengue.
abdpain | Epigastric pain suggests ulcer disease. Severe pain suggests ischemia.
heartburn | Suggests esophagitis or ulcer.
indigestion | Early fullness suggests gastric malignancy.
hemorrhoid | A common source of fresh blood.
fatigue | Suggests chronic blood loss.
pallor | Suggests anemia.
bruise | Suggests a bleeding disorder.
edema | Suggests chronic liver disease.`,
risk: 'm.nsaid m.meds i.liver i.ulcer i.blood i.kidney i.heart i.cancer x.alcohol x.smoke f.cancer m.trans m.surg'},

jaun: {t: 'Yellowing', n: 'jaundice', f: 'paninilaw', kw: /jaund|nilaw|yellow|icter/, self: 'jaundice',
mods: 'Eating=pagkain; Fatty food=matatabang pagkain; Alcohol=alak; Fasting or illness=gutom o may sakit',
own: `
who | who noticed it and where first | Sino po ang unang nakapansin, at saan unang nanilaw, sa mata o balat? | Who noticed it first, and did the eyes or the skin turn yellow first? | t | Dates the onset.
prod | illness before the yellowing | Bago po manilaw, may lagnat, pagsusuka, pananakit o pagkawala ng gana po ba? | Before the yellowing, was there fever, vomiting, pain or loss of appetite? | t | A prodrome suggests hepatitis.
wax | yellowing that comes and goes | Nawawala at bumabalik po ba ang paninilaw? | Does the yellowing come and go? | y | Fluctuation suggests stones or hemolysis.
raw | intake of raw shellfish or unsafe water | Kumain po ba kayo ng hilaw na talaba o uminom ng hindi malinis na tubig? | Have you eaten raw shellfish or drunk unsafe water? | y | Hepatitis A and E exposure.
needle! | exposure to needles, tattoos or blood | Naturukan, natusok ng karayom, nagpa-tattoo o nasalinan na po ba kayo ng dugo? | Any needle injury, tattoo or blood transfusion? | y | Hepatitis B and C exposure.
hepfam! | household member or partner with hepatitis | May kasama po ba sa bahay o partner na may hepatitis? | Does anyone at home or your partner have hepatitis? | y | Hepatitis B spreads in households.
pcm! | paracetamol intake | Ilang paracetamol po ang iniinom ninyo sa isang araw, at ilang araw na? | How much paracetamol a day, and for how many days? | t | Overdose causes acute liver failure.
herbal! | herbal medicines, supplements or TB medicines | Umiinom po ba kayo ng herbal, supplements o gamot sa TB? | Do you take herbal medicines, supplements or TB medicines? | y | Common causes of drug-induced liver injury.
bleed! | easy bleeding since the yellowing | Madali po ba kayong magdugo o magpasa mula nang manilaw? | Do you bleed or bruise easily since it started? | y | Suggests impaired clotting.
sleepw! | sleeping by day and awake at night | Baligtad po ba ang tulog ninyo, gising sa gabi at tulog sa araw? | Do you sleep by day and stay awake at night? | y | An early sign of hepatic encephalopathy.`,
ask: `
fever! | With pain and jaundice, suggests cholangitis.
abdpain! | Painful jaundice suggests stones. Painless jaundice suggests malignancy.
confusion! | Suggests hepatic encephalopathy.
hematemesis! | Suggests varices.
melena! | Suggests varices or ulcer bleeding.
oliguria! | Suggests leptospirosis or hepatorenal syndrome.
acholic! | Suggests biliary obstruction.
distension! | Suggests ascites.
wtloss! | Suggests malignancy.
chills! | Suggests cholangitis.
darkurine | Suggests conjugated hyperbilirubinemia.
itch | Suggests cholestasis.
anorexia | Common in hepatitis.
vomiting | Common in hepatitis and biliary disease.
myalgia | Calf pain suggests leptospirosis.
eyered | Suggests leptospirosis.
pallor | Suggests hemolysis.
jointpain | Can precede hepatitis B.
rash | Consider drug reaction or viral infection.
edema | Suggests chronic liver disease.
bowelchange | Consider malignancy with liver spread.`,
risk: 'i.liver i.stones i.cancer i.blood i.hiv x.alcohol m.meds m.trans m.surg v.hepb f.liver f.cancer', exp: 'flood travel food'},

edema: {t: 'Swelling (manas)', n: 'edema', f: 'pamamanas', kw: /edema|swell|manas|pamamaga|namamaga|swollen/, self: 'edema',
ch: 'Leaves a dent when pressed=lumulubog kapag diniin; Firm=matigas; Red and warm=mapula at mainit; Painless=walang sakit; Painful=masakit',
loc: 'Both legs=parehong binti; One leg=isang binti; Face or eyelids=mukha o talukap; Abdomen=tiyan; Arms or hands=braso o kamay; Whole body=buong katawan; Genitals=ari',
mods: 'Prolonged standing=matagal na pagtayo; Raising the legs=pagtaas ng paa; Salty food=maalat na pagkain; Morning=umaga; End of the day=gabi; Diuretics=gamot na pampaihi; Menstruation=regla',
own: `
first! | site where it began and how it spread | Saan po unang namaga, sa mukha o sa paa? Saan po kumalat? | Where did it start, the face or the feet? Where did it spread? | t | Starting in the face suggests kidney disease. Starting in the legs suggests heart or liver disease.
side! | one-sided or two-sided | Pareho po ba ang laki ng dalawang binti? | Are both legs the same size? | Both equal=pareho; One is larger=mas malaki ang isa | One-sided swelling suggests DVT or cellulitis.
up | highest level reached | Hanggang saan po umabot ang manas? | How high has the swelling reached? | t | Tracks progression.
wt | weight gain | Bumigat po ba ang timbang ninyo? Ilang kilo, at gaano katagal? | Have you gained weight? How many kilos, over how long? | t | Estimates retained fluid.
immob! | recent immobility, long travel, surgery or hormone use | Kamakailan po ba, matagal kayong nakahiga, bumiyahe nang mahaba, naoperahan o uminom ng pills? | Recently, have you been bedridden, traveled long, had surgery or used hormonal pills? | y | Risk factors for DVT.
throat | infection of the throat or skin in the past month | Nagka-sore throat o sugat sa balat po ba kayo nitong nakaraang buwan? | Did you have a sore throat or skin infection in the past month? | y | Suggests post-infectious glomerulonephritis.
ccb | use of amlodipine, steroids or pain relievers | Umiinom po ba kayo ng amlodipine, steroid o gamot sa sakit? | Do you take amlodipine, steroids or pain relievers? | y | Common medicine-related causes.
diet | poor protein intake | Humina po ba kayong kumain ng karne, isda o itlog? | Have you been eating less meat, fish or eggs? | y | Consider low albumin.
dial! | dialysis and missed sessions | Nagda-dialysis po ba kayo? May nakaligtaan po ba? | Are you on dialysis? Have you missed any session? | t | Missed sessions cause fluid overload.`,
ask: `
dyspnea! | Suggests heart failure or fluid overload.
orthopnea! | Suggests heart failure.
pnd! | Suggests heart failure.
chestpain! | With one-sided swelling, think of embolism.
calfpain! | Suggests DVT.
oliguria! | Suggests kidney injury.
foamy! | Suggests nephrotic syndrome.
darkurine! | Suggests glomerulonephritis.
hematuria! | Suggests glomerulonephritis.
fever! | With a red, warm area, suggests cellulitis.
jaundice! | Suggests liver disease.
exdyspnea | Suggests heart failure.
distension | Suggests ascites.
palp | Suggests arrhythmia or thyroid disease.
fatigue | Common in heart failure and hypothyroidism.
coldint | Suggests hypothyroidism.
rash | Consider lupus or cellulitis.
jointpain | Consider lupus.
nausea | With low urine output, suggests uremia.
itch | Suggests uremia or cholestasis.
wtloss | Hidden weight loss suggests malignancy.
lump | Enlarged nodes can block drainage.`,
risk: 'i.heart i.kidney i.liver i.htn i.dm i.thyroid i.cancer m.nsaid m.meds m.surg x.alcohol x.diet o.lmp f.kidney'},

weak: {t: 'Weakness or numbness', n: 'weakness', f: 'panghihina', kw: /weak|nghihina|mahina(?!ng kumain)|paraly|stroke|numb|manhid|hindi maigalaw/,
ch: 'Loss of strength=walang lakas; Heaviness=mabigat; Numbness=manhid; Tingling=parang tinutusok-tusok; Clumsiness=hindi makontrol; Tires with use=napapagod sa paggamit',
loc: 'One side of the body=kalahati ng katawan; One limb=isang braso o binti; Both legs=parehong binti; All limbs=lahat ng braso at binti; Face=mukha; Generalized=buong katawan',
mods: 'Repeated use=paulit-ulit na paggamit; Rest=pahinga; End of the day=gabi; Heavy meal=maraming kinain; Heat=init; Neck or back movement=paggalaw ng leeg o likod',
own: `
lkw! | last known well | Anong oras po kayo huling nasa maayos na kalagayan? Sino ang nakakita? | What time were you last completely well? Who saw you? | t | Decides whether stroke treatment is still possible. Get the exact clock time.
wakeup! | symptoms present on waking | Paggising po ba ninyo, naroon na ang panghihina? | Was the weakness already there when you woke up? | y | Last known well is then the time of going to sleep.
tia! | earlier episodes that went away | Nagkaroon na po ba kayo ng ganito na nawala rin agad? | Have you had this before, going away on its own? | y | Suggests a transient ischemic attack.
spread! | pattern of spread | Nagsimula po ba sa paa at umaakyat, o sabay-sabay? | Did it start in the feet and move up, or happen all at once? | t | Ascending weakness suggests Guillain-Barré syndrome.
func | function lost | Ano po ang hindi na ninyo magawa? Tumayo mula sa upuan, magsuklay, humawak ng kutsara, maglakad? | What can you no longer do: rise from a chair, comb your hair, hold a spoon, walk? | t | Separates proximal from distal weakness.
hand | handedness | Kanan po ba o kaliwa ang gamit ninyong kamay? | Are you right- or left-handed? | Right=kanan; Left=kaliwa; Both=pareho | Helps localize lesions that affect speech.
fall! | fall or injury with the weakness | Natumba po ba kayo o nauntog? | Did you fall or hit your head? | y | Consider intracranial or spinal injury.
inf | infection in the past month | Nagtae, nilagnat o inubo po ba kayo nitong nakaraang buwan? | Any diarrhea, fever or cough in the past month? | y | Can precede Guillain-Barré syndrome.
carb | attacks after heavy meals or exercise | Bigla po ba kayong nanghihina pagkatapos kumain nang marami o mag-ehersisyo? | Do you suddenly weaken after a heavy meal or exercise? | y | Suggests periodic paralysis, often with thyroid disease.
blood! | blood thinner use and last dose | Umiinom po ba kayo ng pampalabnaw ng dugo? Kailan ang huling inom? | Do you take a blood thinner? When was the last dose? | t | Affects stroke treatment.
bs! | blood sugar and BP at onset | Nakunan po ba kayo ng BP o blood sugar noong nangyari? Ilan? | Was your BP or blood sugar taken when it happened? What was it? | t | Low blood sugar can mimic stroke.
canned | canned or preserved food that seemed off | Kumain po ba kayo ng de-lata o burong pagkain na iba ang amoy? | Did you eat canned or preserved food that seemed off? | y | Consider botulism.`,
ask: `
focal! | Suggests stroke or another focal lesion.
facial! | Suggests stroke or facial palsy.
speech! | Suggests stroke.
vision! | Suggests a posterior circulation or optic cause.
diplopia! | Suggests myasthenia or a brainstem lesion.
headache! | Suggests hemorrhage.
confusion! | Suggests an intracranial or metabolic cause.
seizure! | Weakness can follow a seizure.
dysphagia! | Aspiration risk. Also suggests myasthenia.
dyspnea! | Respiratory muscle weakness is an emergency.
retention! | With leg weakness, suggests cord or cauda equina compression.
incont! | With leg weakness, suggests cord or cauda equina compression.
saddle! | Suggests cauda equina compression.
backpain! | With leg weakness, suggests cord compression.
headtrauma! | Suggests intracranial bleeding.
fever! | Consider abscess, meningitis or endocarditis.
chestpain! | Consider infarction or dissection.
numb | Its distribution helps localize the lesion.
dizzy | Suggests posterior circulation disease.
palp | Atrial fibrillation can cause stroke. Thyroid disease can cause periodic paralysis.
cramps | Suggests electrolyte problems or motor neuron disease.
myalgia | Suggests myositis.
tremor | Suggests parkinsonism or thyroid disease.
diarrhea | Can cause low potassium.
pallor | Generalized weakness suggests anemia.
polyuria | Suggests diabetes.
wtloss | Suggests malignancy.
lowmood | Depression can present as weakness.`,
risk: 'i.htn i.dm i.chol i.stroke i.heart i.thyroid i.cancer i.kidney x.smoke x.alcohol m.meds m.nsaid m.surg f.stroke o.contra', exp: 'animal'}
};
