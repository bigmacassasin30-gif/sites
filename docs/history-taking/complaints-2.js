// Chief complaints, part 2. Same format as complaints-1.js.
'use strict';
Object.assign(RAW, {
dizz: {t: 'Dizziness', n: 'dizziness', f: 'pagkahilo', kw: /dizz|vertigo|hilo/, self: 'dizzy',
ch: 'Spinning=umiikot ang paligid; Lightheaded or near-faint=parang hihimatayin; Unsteady when walking=nawawalan ng balanse; Floating or vague=parang lutang',
mods: 'Turning in bed or moving the head=pagbaling o paggalaw ng ulo; Standing up=pagtayo; Walking=paglalakad; Exertion=pagod; Hot or crowded places=mainit o siksikan; Skipping meals=hindi pagkain; Loud sounds or straining=malakas na tunog o pag-ire; Lying still=paghiga nang hindi gumagalaw; Eating=pagkain; Medicine=gamot',
own: `
dur! | length of each episode | Gaano po katagal ang bawat pagkahilo? | How long does each episode last? | Seconds=segundo; Minutes=ilang minuto; Hours=ilang oras; Constant for days=ilang araw na tuloy-tuloy | Seconds with head movement suggests BPPV. Hours with hearing loss suggests Ménière disease. Days suggests neuritis or stroke.
walk! | ability to stand and walk | Nakakatayo at nakakalakad po ba kayo nang walang alalay? | Can you stand and walk without support? | Walks alone=oo; Needs support=kailangan ng alalay; Cannot stand=hindi makatayo | Being unable to stand unaided suggests a cerebellar stroke.
meds! | new or increased BP, diabetes or sleep medicine | May bago o dinagdagan po bang gamot sa BP, diabetes o pampatulog? | Any new or increased BP, diabetes or sleep medicine? | y | A common reversible cause.
bpbs! | BP and blood sugar during the dizziness | Nakunan po ba kayo ng BP o blood sugar habang nahihilo? Ilan? | Was your BP or blood sugar taken while dizzy? What was it? | t | Checks hypotension and hypoglycemia.
virus | cold or ear infection before onset | Sinipon o nagka-impeksyon po ba kayo sa tenga bago nito? | Did you have a cold or ear infection before this? | y | Suggests vestibular neuritis or labyrinthitis.
fall! | falls because of the dizziness | Natumba na po ba kayo dahil dito? | Have you fallen because of it? | y | Check for injury.
mig | history of migraine | Madalas po ba kayong mag-migraine? | Do you often have migraines? | y | Suggests vestibular migraine.
oto | injected antibiotics or TB injections | Naturukan na po ba kayo ng malakas na antibiotic o gamot sa TB? | Have you had strong antibiotic or TB injections? | y | Some can damage the inner ear.`,
ask: `
syncope! | Clarify what came before, how long it lasted and the recovery.
chestpain! | Suggests a cardiac cause.
palp! | Suggests arrhythmia.
dyspnea! | Suggests anemia or a cardiac cause.
focal! | Suggests posterior circulation stroke.
speech! | Suggests posterior circulation stroke.
diplopia! | Suggests posterior circulation stroke.
dysphagia! | Suggests a brainstem lesion.
facial! | Suggests stroke or a cerebellopontine angle lesion.
numb! | Suggests a central cause.
headache! | Sudden headache or neck pain suggests hemorrhage or arterial dissection.
melena! | Suggests blood loss.
headtrauma! | Consider bleeding or concussion.
hearing | Suggests an inner ear cause.
tinnitus | Suggests Ménière disease.
otalgia | Suggests an ear infection.
eardc | Suggests chronic ear disease.
vomiting | Common in vestibular disease.
pallor | Suggests anemia.
diarrhea | Suggests volume depletion.
fever | Suggests infection.
anxiety | Can cause lightheadedness and tingling.`,
risk: 'm.meds i.htn i.dm i.heart i.stroke i.blood o.lmp o.flow x.alcohol x.diet x.sleep'},

faint: {t: 'Fainting', n: 'loss of consciousness', f: 'pagkawala ng malay', kw: /syncop|faint|himatay|hinimatay|unconscious|walan ng malay|passed out|collapse/, self: 'syncope',
mods: 'Prolonged standing=matagal na pagtayo; Standing up quickly=biglang pagtayo; Exertion=pagod; Pain, fear or seeing blood=sakit, takot o dugo; Hot or crowded places=mainit o siksikan; Coughing, urinating or passing stool=pag-ubo, pag-ihi o pagdumi; Turning the neck or a tight collar=pagbaling ng leeg; Skipping meals=hindi pagkain; Lying down=paghiga',
own: `
wit! | witness account | May nakakita po ba? Maaari ko po ba silang makausap? | Did anyone see it? May I talk to them? | t | The witness often gives the diagnosis.
pos! | position when it happened | Nakatayo, nakaupo o nakahiga po ba kayo noong nangyari? | Were you standing, sitting or lying down? | Standing=nakatayo; Just stood up=kakatayo lang; Sitting=nakaupo; Lying down=nakahiga | Fainting while lying down suggests a cardiac cause or seizure.
exert! | fainting during exertion | Nangyari po ba habang napapagod o nag-eehersisyo? | Did it happen during exertion? | y | Suggests a cardiac cause.
pro! | warning symptoms before it | Bago mawalan ng malay, nagdilim po ba ang paningin, pinagpawisan, nasuka o kumabog ang dibdib? | Before it, did your vision go dark, or did you sweat, feel sick or feel your heart pound? | t | No warning, or palpitations first, suggests a cardiac cause.
len! | length of unconsciousness | Gaano po katagal kayong walang malay? | How long were you unconscious? | t | Syncope is usually brief.
jerk! | jerking, stiffening or eyes rolling | Nangisay, nanigas o tumirik po ba ang mata ninyo? Gaano katagal? | Did you jerk, stiffen or roll your eyes? For how long? | y | Long or rhythmic jerking suggests a seizure. Brief twitching can occur in syncope.
tong! | tongue biting or loss of urine or stool | Nakagat po ba ninyo ang dila, o naihi o nadumi? | Did you bite your tongue, or lose urine or stool? | y | Biting the side of the tongue suggests a seizure.
after! | state after waking | Pagkagising po ninyo, malinaw po ba agad ang isip, o nalito? Gaano katagal? | After waking, were you clear at once or confused? For how long? | t | Prolonged confusion suggests a seizure.
col | color during the event | Ano po ang kulay ninyo noon, maputla o nangingitim? | Were you pale or bluish? | t | Ask the witness.
hurt! | injury from the fall | Nasaktan po ba kayo sa pagbagsak? Nauntog? | Were you hurt when you fell? Did you hit your head? | y | Check for head injury.
num | number of previous episodes | Ilang beses na po ito nangyari, at kailan ang una? | How many times has this happened, and when was the first? | t | One or two recent episodes are more worrying than many over years.
drive | driving or machine work | Nagmamaneho o gumagamit po ba kayo ng makina sa trabaho? | Do you drive or use machines at work? | y | Affects safety advice.`,
ask: `
chestpain! | Suggests a cardiac cause, embolism or dissection.
palp! | Suggests arrhythmia.
dyspnea! | Suggests embolism or a cardiac cause.
headache! | Sudden headache suggests hemorrhage.
focal! | Suggests stroke or a post-seizure state.
speech! | Suggests stroke.
abdpain! | Suggests internal bleeding, such as ectopic pregnancy.
melena! | Suggests blood loss.
vagbleed! | Suggests blood loss or ectopic pregnancy.
fever! | Suggests sepsis or dengue.
calfpain! | Raises concern for embolism.
vomiting | Suggests volume loss.
diarrhea | Suggests volume loss.
dizzy | Clarifies warning symptoms.
pallor | Suggests anemia.
sweating | Suggests vasovagal syncope or low blood sugar.
anxiety | Consider only after excluding dangerous causes.`,
risk: 'i.heart i.htn i.dm i.epil i.stroke i.blood f.sudden f.heart m.meds o.lmp o.missed x.alcohol'},

palp: {t: 'Palpitations', n: 'palpitations', f: 'kabog ng dibdib', kw: /palpit|kabog|racing|tibok/, self: 'palp',
ch: 'Fast and regular=mabilis at regular; Fast and irregular=mabilis at hindi regular; Skipped or extra beats=may lumalaktaw; Strong pounding=malakas ang kabog; Fluttering=parang kumakampay',
mods: 'Exertion=pagod; Rest=pahinga; Stress or fear=kaba o takot; Coffee, tea or energy drinks=kape, tsaa o energy drink; Alcohol=alak; Lying on the left side=pagtagilid sa kaliwa; Standing up=pagtayo; Holding the breath or straining=pagpigil ng hinga o pag-ire',
own: `
tap! | rhythm tapped out by the patient | Maaari po bang itapik ninyo sa mesa ang bilis at ritmo? | Can you tap the speed and rhythm on the table? | t | Shows if it is fast, slow, regular or irregular.
onoff! | abrupt start and stop | Biglaan po ba ang simula at tigil, parang switch? | Does it start and stop suddenly, like a switch? | y | Suggests a supraventricular tachycardia.
rate | measured pulse during an episode | Nabilang po ba ang pulso ninyo noong kumakabog? Ilan? | Was your pulse counted during it? What was it? | t | Helps identify the rhythm.
ecg | previous ECG | Na-ECG na po ba kayo? Ano ang sinabi? | Have you had an ECG? What were you told? | t | Compare with today’s tracing.
stim | decongestants, asthma medicine, slimming products or stimulants | Umiinom po ba kayo ng gamot sa sipon, hika, pampapayat o energy drink? | Do you take cold, asthma or slimming medicines, or energy drinks? | y | Common triggers.`,
ask: `
syncope! | Suggests a dangerous arrhythmia.
chestpain! | Suggests ischemia.
dyspnea! | Suggests heart failure or embolism.
dizzy! | Suggests low output.
focal! | Atrial fibrillation can cause stroke.
melena! | Bleeding causes anemia and a fast heartbeat.
fever | Fever raises the heart rate.
heatint | Suggests hyperthyroidism.
tremor | Suggests hyperthyroidism.
wtloss | Suggests hyperthyroidism.
neckmass | Suggests a goiter.
diarrhea | Suggests hyperthyroidism or low potassium.
pallor | Suggests anemia.
sweating | Suggests hyperthyroidism, low blood sugar or pheochromocytoma.
headache | With sweating attacks, consider pheochromocytoma.
edema | Suggests heart failure.
orthopnea | Suggests heart failure.
anxiety | Panic attacks cause palpitations.
insomnia | Can be a trigger or an effect.`,
risk: 'i.heart i.htn i.thyroid i.dm i.blood i.stroke f.sudden f.heart f.thyroid x.caff x.alcohol x.smoke m.meds o.lmp o.flow'},

seiz: {t: 'Seizure', n: 'seizure', f: 'kombulsyon', kw: /seizure|kombul|convuls|epilep|nangisay/, self: 'seizure',
ch: 'Whole-body stiffening and jerking=nanigas at nangisay ang buong katawan; One side or limb only=isang side o bahagi lang; Staring or unresponsive=nakatulala; Repeated movements=paulit-ulit na kilos; Sudden drop=biglang bagsak',
mods: 'Lack of sleep=puyat; Missed medicine=nakaligtaang gamot; Fever=lagnat; Alcohol or stopping alcohol=alak o biglang pagtigil; Flashing lights=kumikislap na ilaw; Stress=stress; Menstruation=regla',
own: `
wit! | witness account from start to finish | Sino po ang nakakita? Pakikwento po mula umpisa hanggang matapos. | Who saw it? Please describe it from start to finish. | t | The witness account is the most useful part of this history.
len! | length of the seizure | Ilang minuto po tumagal? | How many minutes did it last? | t | Five minutes or more is status epilepticus.
clus! | repeated seizures without full recovery | Umulit po ba bago tuluyang nagising? | Did it repeat before full recovery? | y | This is status epilepticus.
begin! | body part where it began | Saang bahagi po ng katawan nagsimula? Saan bumaling ang mata o ulo? | Which body part started first? Which way did the eyes or head turn? | t | A focal start suggests a structural lesion.
aura | warning before the seizure | Bago mangyari, may kakaiba po bang naamoy, nakita o naramdaman? | Before it, was there a strange smell, sight or feeling? | t | An aura suggests a focal seizure.
aware | awareness during the event | Naaalala po ba ninyo ang nangyari habang inaatake? | Do you remember what happened during it? | Fully aware=oo, lahat; Partly aware=kaunti; No memory=wala | Classifies the seizure.
tong | tongue biting or loss of urine or stool | Nakagat po ba ang dila, o naihi o nadumi? | Was there tongue biting, or loss of urine or stool? | y | Supports a true seizure.
post! | state after the seizure | Pagkatapos po, nalito, inantok, sumakit ang ulo o nanghina ang isang side? Gaano katagal? | Afterward, was there confusion, sleepiness, headache or weakness of one side? For how long? | t | Weakness of one side afterward suggests a focal lesion.
first! | first seizure ever | Ito po ba ang unang beses? | Is this the first time ever? | First ever=oo; Has had others=hindi | A first seizure needs a full work-up.
freq | seizure frequency and last seizure | Kung hindi, gaano po kadalas at kailan ang huli bago ito? | If not, how often, and when was the last one before this? | t | Shows control.
aed! | seizure medicines and missed doses | Ano pong gamot sa kombulsyon ang iniinom, at may nakaligtaan po ba? | What seizure medicine do you take, and have you missed doses? | t | Missed doses are a common cause.
etoh! | last alcoholic drink | Kailan po kayo huling uminom ng alak? Biglang tumigil po ba? | When was your last alcoholic drink? Did you stop suddenly? | t | Consider alcohol withdrawal.
birth | birth problems, childhood seizures or brain infection | May problema po ba noong ipinanganak, kombulsyon noong bata, o impeksyon sa utak? | Any problems at birth, childhood seizures or brain infection? | y | Risk factors for epilepsy.
pork | eating undercooked pork | Kumakain po ba kayo ng baboy na hindi lutong-luto? | Do you eat undercooked pork? | y | Consider neurocysticercosis.`,
ask: `
fever! | Suggests a central nervous system infection.
neckstiff! | Suggests meningitis.
headache! | Suggests hemorrhage, a mass or infection.
focal! | Suggests a structural lesion.
confusion! | Suggests encephalitis or a metabolic cause.
headtrauma! | Can be a cause or a result.
vomiting! | Suggests raised pressure.
chestpain! | Consider cardiac syncope with jerking.
palp! | Consider cardiac syncope with jerking.
polyuria | Suggests high blood sugar.
diarrhea | Suggests electrolyte loss.
wtloss | Suggests malignancy, TB or HIV.
cough | Consider TB meningitis or tuberculoma.
vision | Suggests a structural lesion.`,
risk: 'i.epil i.stroke i.dm i.kidney i.cancer i.tb i.hiv i.htn x.alcohol m.meds o.lmp o.missed', exp: 'animal travel'},

alt: {t: 'Confusion or drowsiness', n: 'change in sensorium', f: 'pagbabago sa malay o pag-iisip', kw: /confus|drows|altered|sensorium|nalilito|\blito\b|antukin|hindi makausap|tulala|incoheren/, self: 'confusion',
ch: 'Drowsy=antok na antok; Agitated=hindi mapakali; Confused speech=hindi maintindihan ang sinasabi; Does not recognize people=hindi nakakakilala; Hard to wake=mahirap gisingin; Sees or hears things=may nakikita o naririnig',
mods: 'Night=gabi; Morning=umaga; After medicine=pagkatapos uminom ng gamot; After eating or sugar=pagkatapos kumain o uminom ng matamis',
own: `
inf! | informant and relationship | Kayo po ay ano ng pasyente? Kailan po ninyo siya huling nakitang maayos? | How are you related to the patient? When did you last see them well? | t | The history must come from someone who knows the patient.
base! | usual mental state | Dati po, nakakausap ba siya nang maayos? Kaya ba niyang mag-isa? | Before this, could the patient converse normally and manage alone? | t | You need the baseline to judge the change.
wave! | fluctuation during the day | Pabago-bago po ba, may oras na maayos at may oras na hindi? | Does it come and go, with clear and unclear periods? | y | Suggests delirium.
glu! | blood sugar taken | Nakunan po ba ng blood sugar? Ilan? | Was the blood sugar taken? What was it? | t | Low blood sugar is quickly treatable. Check it now if not done.
meds! | new medicines, sedatives or insulin | May bago po bang gamot, pampatulog, insulin o gamot sa diabetes? | Any new medicines, sleeping pills, insulin or diabetes medicine? | t | Medicines are a leading cause.
tox! | possible overdose, poison or drug use | May posibilidad po bang may nainom na lason, sobrang gamot o droga? | Could the patient have taken poison, too much medicine or drugs? | y | Ask privately. Look for empty bottles.
etoh! | last alcoholic drink | Umiinom po ba siya ng alak? Kailan ang huli? | Does the patient drink alcohol? When was the last drink? | t | Consider intoxication, withdrawal or Wernicke encephalopathy.
urine | last urination and bowel movement | Kailan po siya huling umihi at dumumi? | When did the patient last pass urine and stool? | t | Retention and constipation can cause delirium.
co! | generator or charcoal used indoors | May generator o uling po bang gamit sa loob ng bahay? | Was a generator or charcoal used indoors? | y | Consider carbon monoxide.`,
ask: `
fever! | Suggests sepsis or a central nervous system infection.
neckstiff! | Suggests meningitis.
headache! | Suggests an intracranial cause.
focal! | Suggests stroke.
speech! | Aphasia can be mistaken for confusion.
seizure! | Consider a post-seizure state.
headtrauma! | Consider subdural hematoma.
vomiting! | Suggests raised pressure or a metabolic cause.
dyspnea! | Consider hypoxia or high carbon dioxide.
chestpain! | Consider infarction, especially in older patients.
oliguria! | Suggests uremia.
jaundice! | Suggests hepatic encephalopathy.
melena! | Bleeding can trigger hepatic encephalopathy.
polyuria! | Suggests a hyperglycemic crisis or high calcium.
dysuria | Urinary infection is a common trigger in older patients.
cough | Pneumonia is a common trigger in older patients.
diarrhea | Suggests dehydration or electrolyte loss.
constipation | A common trigger in older patients.
halluc | Consider delirium, withdrawal or psychosis.
wtloss | Suggests malignancy.
lowmood | Severe depression can look like confusion.`,
risk: 'i.dm i.kidney i.liver i.stroke i.htn i.asthma i.epil i.cancer i.hiv i.thyroid i.psych m.meds x.alcohol', exp: 'flood sick'},

urin: {t: 'Urinary problem', n: 'urinary symptoms', f: 'problema sa pag-ihi', kw: /dysuri|urin|\bihi\b|umihi|umiihi|pag-ihi|\buti\b|balisawsaw|hematuria/,
ch: 'Burning=mahapdi; Blood in urine=may dugo; Frequent small amounts=madalas pero kaunti; Cannot pass urine=hindi makaihi; Weak stream=mahina ang daloy; Cloudy or foul-smelling=malabo o mabaho; Leaking=tumatagas',
mods: 'Urinating=pag-ihi; Movement=paggalaw; Drinking water=pag-inom ng tubig; Holding the urine=pagpigil ng ihi; Intercourse=pakikipagtalik; Pain reliever=gamot sa sakit',
own: `
part | when in the stream it hurts | Kailan po masakit, sa simula, habang umiihi o sa dulo? | When does it hurt: at the start, during or at the end? | Start=simula; Throughout=buong pag-ihi; End=dulo; No pain=walang sakit | Pain at the start suggests urethritis. Pain at the end suggests bladder disease.
amt! | urine amount and frequency | Ilang beses po kayong umiihi sa araw at sa gabi, at gaano karami? | How often do you urinate by day and by night, and how much? | t | Compare with the usual pattern.
last! | last urination | Kailan po kayo huling nakaihi? | When did you last pass urine? | t | Retention needs prompt relief.
bl! | blood in urine: color, clots and pain | Kung may dugo, ano po ang kulay, may buo-buo, at masakit po ba? | If there is blood, what color, any clots, and is it painful? | t | Painless visible blood suggests malignancy until ruled out.
prev | previous urinary infection | Nagka-UTI na po ba kayo dati? Ilang beses nitong nakaraang taon? | Have you had a urinary infection? How many times in the past year? | y | Recurrent infection needs a different work-up.
cult | previous urine culture and antibiotics | Na-culture na po ba ang ihi ninyo? Anong antibiotic ang nainom? | Have you had a urine culture? Which antibiotics have you taken? | t | Points to possible resistance.
cath! | recent catheter or urologic procedure | Nalagyan na po ba kayo ng catheter o naoperahan sa daluyan ng ihi? | Have you had a catheter or a urinary procedure? | y | Makes the infection complicated.
food | food, medicine or exercise that colors urine | Kumain po ba kayo ng dragon fruit o beets, uminom ng rifampicin, o nag-ehersisyo nang matindi? | Did you eat dragon fruit or beets, take rifampicin, or exercise hard? | y | Can color urine without bleeding.
water | daily water intake | Ilang baso po ng tubig ang naiinom ninyo sa isang araw? | How many glasses of water do you drink a day? | t | Low intake raises stone and infection risk.
partner | new partner or partner with symptoms | May bago po ba kayong partner, o may sintomas ang partner ninyo? | Do you have a new partner, or does your partner have symptoms? | y | Ask in private. Suggests a sexually transmitted infection.`,
ask: `
fever! | Suggests pyelonephritis or prostatitis.
chills! | Suggests bacteremia.
flank! | Suggests pyelonephritis or a stone.
hematuria! | Painless blood suggests malignancy until ruled out.
retention! | Acute retention needs prompt relief.
oliguria! | Suggests kidney injury or obstruction.
vomiting! | May not tolerate oral treatment.
confusion! | Suggests sepsis or uremia.
focal! | Leg weakness with retention suggests cord compression.
saddle! | With retention, suggests cauda equina compression.
dysuria | Suggests lower urinary infection or a sexually transmitted infection.
frequency | Suggests cystitis.
urgency | Suggests cystitis or an overactive bladder.
hesitancy | Suggests outlet obstruction.
stream | Suggests outlet obstruction.
residual | Suggests outlet obstruction.
nocturia | Suggests prostate disease, diabetes or heart failure.
incont | Can be overflow, urge or stress.
foamy | Suggests protein loss.
edema | Suggests glomerular disease.
polyuria | Suggests diabetes.
polydipsia | Suggests diabetes.
stones | Suggests stone recurrence.
backpain | With prostate symptoms, consider metastasis.
vagdc | Suggests vaginitis or cervicitis.
penisdc | Suggests urethritis.
genpain | Suggests epididymitis or prostatitis.
wtloss | Suggests malignancy.`,
risk: 'i.dm i.kidney i.stones i.htn i.cancer i.tb i.gout o.lmp o.missed x.smoke x.job m.meds m.nsaid m.allergy f.kidney'},

joint: {t: 'Joint pain', n: 'joint pain', f: 'sakit ng kasukasuan', kw: /joint|arthr|kasu|tuhod|knee|gout|rayuma|bukung/, self: 'jointpain', pain: 1,
ch: 'Throbbing=pumipintig; Dull or aching=nangangalay; Sharp=parang tinutusok; Burning=mahapdi; Stiff=naninigas',
loc: 'Big toe=hinlalaki sa paa; Ankle=bukung-bukong; Knee=tuhod; Hip=balakang; Small joints of the hand=maliliit na kasukasuan ng kamay; Wrist=pulso; Elbow=siko; Shoulder=balikat; Spine=gulugod',
rad: 'Up or down the limb=pataas o pababa; Back=likod',
mods: 'Use or walking=paggamit o paglalakad; Rest=pahinga; Morning=umaga; Seafood, internal organs or red meat=lamang-dagat, laman-loob o karne; Beans or alcohol=munggo o alak; Light touch or a blanket=dampi o kumot; Cold weather=malamig na panahon; Climbing or squatting=pag-akyat o pag-squat; Pain reliever=gamot sa sakit; Cold or warm compress=malamig o mainit na compress',
own: `
num! | number and pattern of joints | Ilang kasukasuan po? Magkabila po ba? Alin ang nauna at sumunod? | How many joints? Both sides? Which came first and next? | t | One hot joint is treated as septic until ruled out. Symmetric small joints suggest rheumatoid arthritis.
migr! | pain that moves from joint to joint | Lumilipat po ba ang sakit, gumagaling ang isa bago sumakit ang iba? | Does it move, with one joint healing before another starts? | y | Suggests rheumatic fever or gonococcal arthritis.
bear! | inability to bear weight or move the joint | Hindi po ba ninyo maigalaw o maitapak? | Are you unable to move it or put weight on it? | y | Suggests septic arthritis or fracture.
hot! | redness and warmth of the joint | Mapula at mainit po ba ang kasukasuan? | Is the joint red and hot? | y | Suggests infection or crystals.
stiff | length of morning stiffness | Gaano po katagal ang paninigas sa umaga? | How long does the morning stiffness last? | None=wala; Under 30 minutes=wala pang 30 minuto; 30 minutes to an hour=30 minuto hanggang isang oras; Over an hour=higit isang oras | Long morning stiffness suggests inflammatory arthritis.
inj! | recent joint injury | Natapilok, nabagsak o natamaan po ba? | Any recent injury to it? | y | Consider fracture, bleeding or ligament injury.
lock | locking, giving way or clicking | Nagla-lock, bumibigay o tumutunog po ba? | Does it lock, give way or click? | y | Suggests a meniscus or ligament injury.
proc! | joint injection, surgery or implant | Naturukan, naoperahan o may bakal po ba sa kasukasuang iyan? | Has that joint been injected, operated on or replaced? | y | Raises the risk of septic arthritis.
uric | previous uric acid level and gout attacks | Nasuri na po ba ang uric acid ninyo? Ilan? Ilang atake na sa isang taon? | Has your uric acid been checked? What was it? How many attacks a year? | t | Shows gout control.
back | back stiffness that improves with movement | Naninigas po ba ang likod sa umaga at gumiginhawa kapag gumalaw? | Is your back stiff in the morning, easing as you move? | y | Suggests spondyloarthritis.
ray | fingers turning white or blue in the cold | Namumuti o nangingitim po ba ang mga daliri kapag malamig? | Do your fingers turn white or blue in the cold? | y | Suggests lupus or scleroderma.
dry | dry eyes or mouth | Tuyo po ba lagi ang mata o bibig ninyo? | Are your eyes or mouth always dry? | y | Suggests Sjögren syndrome.`,
ask: `
fever! | With one swollen joint, think of septic arthritis.
jointswell! | Suggests true arthritis rather than aches.
chills! | Suggests bacteremia.
chestpain! | Suggests lupus or rheumatic carditis.
dyspnea! | Suggests carditis or lung involvement.
rash! | Consider lupus, psoriasis, chikungunya or gonococcal infection.
foamy! | Suggests lupus nephritis.
bruise! | Bleeding into a joint suggests a clotting disorder.
wtloss | Suggests malignancy, TB or active rheumatic disease.
mouthulcer | Suggests lupus or Behçet disease.
hairnail | Suggests lupus or psoriasis.
eyered | Suggests spondyloarthritis or reactive arthritis.
sorethroat | A recent sore throat raises concern for rheumatic fever.
dysuria | Suggests reactive or gonococcal arthritis.
vagdc | Suggests gonococcal arthritis.
penisdc | Suggests gonococcal arthritis.
diarrhea | Suggests reactive or bowel-related arthritis.
backpain | Suggests spondyloarthritis.
numb | Suggests nerve compression or vasculitis.
focal | Suggests neck or spine involvement.
fatigue | Common in inflammatory disease.`,
risk: 'i.gout i.kidney i.dm i.tb i.blood i.liver x.alcohol x.diet x.job m.meds m.nsaid k.rheum f.arth'},

back: {t: 'Back pain', n: 'back pain', f: 'sakit ng likod', kw: /back pain|\blikod\b|lumbar|balakang/, self: 'backpain', pain: 1,
ch: 'Dull or aching=nangangalay; Sharp or stabbing=parang tinutusok; Electric or shooting=parang kinukuryente; Burning=mahapdi; Tearing=parang napupunit; Cramping or colicky=humihilab',
loc: 'Upper back=itaas ng likod; Lower back=ibaba ng likod; Midline over the spine=gitna, sa gulugod; One side=isang side; Flank=tagiliran; Buttock=puwit',
rad: 'Buttock or thigh=puwit o hita; Below the knee=lampas tuhod; Groin=singit; Abdomen or chest=tiyan o dibdib',
mods: 'Movement or bending=paggalaw o pagyuko; Lifting=pagbubuhat; Sitting=pag-upo; Walking or standing=paglalakad o pagtayo; Leaning forward=pagyuko paharap; Lying down=paghiga; Night=gabi; Coughing or straining=pag-ubo o pag-ire; Rest=pahinga; Pain reliever=gamot sa sakit',
own: `
nite! | night pain or pain not relieved by rest | Masakit po ba kahit nakahiga o natutulog? | Does it hurt even when lying down or asleep? | y | Suggests infection or malignancy.
inj! | fall, accident or heavy lifting | Nahulog, naaksidente o nagbuhat po ba ng mabigat bago nito? | Did you fall, have an accident or lift something heavy before this? | y | Consider fracture, even after a minor fall in older patients.
ster! | long-term steroid use or osteoporosis | Matagal na po ba kayong umiinom ng steroid, o may osteoporosis? | Have you used steroids for long, or do you have osteoporosis? | y | Raises the risk of compression fracture.
mon! | pain lasting over a month despite treatment | Mahigit isang buwan na po ba kahit nagagamot? | Has it lasted over a month despite treatment? | y | Raises concern for malignancy or infection.
walkd | walking distance before leg pain | Gaano po kalayo ang nalalakad bago sumakit o manghina ang binti? | How far can you walk before your legs hurt or weaken? | t | Suggests spinal stenosis or arterial disease.
stiff | morning stiffness that eases with movement | Naninigas po ba sa umaga at gumiginhawa kapag gumalaw? | Is it stiff in the morning, easing as you move? | y | Suggests inflammatory back pain.
proc! | recent spine injection, surgery or epidural | Naturukan o naoperahan po ba kayo sa likod? | Have you had a spine injection, surgery or epidural? | y | Consider epidural abscess or hematoma.
job | work posture and lifting | Sa trabaho po, madalas ba kayong magbuhat, yumuko o umupo nang matagal? | At work, do you often lift, bend or sit for long? | t | Suggests a mechanical cause.`,
ask: `
retention! | Suggests cauda equina compression.
incont! | Suggests cauda equina compression.
saddle! | Suggests cauda equina compression.
focal! | Progressive leg weakness needs urgent imaging.
numb! | Its distribution shows the nerve root.
fever! | Suggests vertebral infection or pyelonephritis.
wtloss! | Suggests malignancy or TB of the spine.
nightsweat! | Suggests TB of the spine.
chestpain! | Consider dissection or infarction.
abdpain! | Consider aneurysm, pancreatitis or ulcer.
syncope! | Consider ruptured aneurysm.
cough | With spine pain, consider TB.
dysuria | Suggests pyelonephritis.
hematuria | Suggests a stone.
stream | In older men, consider prostate cancer with bone spread.
breastlump | Consider metastasis.
jointpain | Suggests spondyloarthritis.
rash | Blisters on one side suggest shingles.
vagdc | Suggests pelvic disease.
dysmen | Suggests endometriosis.`,
risk: 'i.cancer i.tb i.kidney i.stones i.dm i.hiv i.htn x.job x.smoke m.meds m.nsaid m.surg m.inj o.lmp'},

mass: {t: 'Lump or mass', n: 'mass', f: 'bukol', kw: /bukol|lump|\bmass\b|tumor|goiter|bosyo/,
ch: 'Soft=malambot; Rubbery=parang goma; Hard=matigas; Moves=gumagalaw; Fixed=hindi gumagalaw; Pulsating=pumipintig; Painful=masakit; Painless=walang sakit',
loc: 'Front of the neck=harap ng leeg; Side of the neck=gilid ng leeg; Breast=suso; Armpit=kilikili; Abdomen=tiyan; Groin=singit; Limb=braso o binti; Back=likod; Genitals=ari',
mods: 'Swallowing=paglunok; Eating=pagkain; Coughing or straining=pag-ubo o pag-ire; Standing=pagtayo; Lying down=paghiga; Menstruation=regla; Antibiotics=antibiotic; Massage or hilot=hilot',
own: `
found | how it was found | Paano po ninyo unang napansin? | How did you first notice it? | t | Dates the onset.
size! | size at first and now | Gaano po kalaki noong una, at gaano na ngayon? Kasinlaki ng ano? | How big was it at first, and how big is it now? Compare it with an object. | t | Growth rate helps separate benign from malignant.
fast! | rapid growth | Mabilis po bang lumaki sa loob ng ilang linggo? | Has it grown quickly within weeks? | y | Suggests malignancy, bleeding or infection.
numb | number of masses | Iisa lang po ba, o may iba pa? | Is there only one, or are there others? | t | Several nodes suggest a systemic disease.
skin! | skin change, ulcer or discharge over it | Nagbago po ba ang balat sa ibabaw, nagsugat o may lumalabas? | Has the skin over it changed, broken or drained? | y | Suggests malignancy, abscess or TB.
red | mass that disappears or can be pushed back | Nawawala po ba o naibabalik kapag humiga o diniin? | Does it disappear or go back in when you lie down or press it? | y | Suggests a hernia.
stuck! | mass that suddenly became painful and stuck | Bigla po bang sumakit at hindi na maibalik? | Did it suddenly become painful and stuck? | y | Suggests strangulation.
bx | previous ultrasound, biopsy or treatment | Na-ultrasound, na-biopsy o nagamot na po ba ito? Ano ang resulta? | Has it been scanned, biopsied or treated? What was the result? | t | Get copies of the results.
radx! | radiation to the head, neck or chest | Na-radiation na po ba kayo sa ulo, leeg o dibdib? | Have you had radiation to the head, neck or chest? | y | Raises the risk of thyroid cancer.`,
ask: `
wtloss! | Suggests malignancy or TB.
nightsweat! | Suggests lymphoma or TB.
fever! | Suggests infection or lymphoma.
dyspnea! | With a neck mass, suggests airway compression.
dysphagia! | Suggests compression or malignancy.
hoarse! | Suggests nerve involvement by malignancy.
lump! | Look for other nodes.
jaundice! | With an abdominal mass, suggests hepatobiliary malignancy.
melena! | With an abdominal mass, suggests GI malignancy.
obstipation! | With a groin or abdominal mass, suggests obstruction.
epistaxis! | With a neck node, consider nasopharyngeal cancer.
hemoptysis! | Consider lung cancer or TB.
nipple! | Suggests breast malignancy.
cough | Consider TB or lung cancer.
heatint | Suggests hyperthyroidism.
coldint | Suggests hypothyroidism.
palp | Suggests hyperthyroidism.
tremor | Suggests hyperthyroidism.
breastpain | Suggests a benign or inflammatory cause.
backpain | Consider bone metastasis.
bowelchange | Suggests colorectal malignancy.
hematuria | With a flank mass, suggests renal malignancy.
tooth | Dental infection can enlarge neck nodes.
otalgia | With a neck mass, consider throat cancer.
tbexp | Neck nodes are a common site of TB.`,
risk: 'i.cancer i.tb i.thyroid i.hiv i.liver x.smoke x.alcohol f.cancer f.thyroid o.menarche o.g o.contra m.surg'},

wt: {t: 'Weight loss or poor appetite', n: 'weight loss', f: 'pamamayat', kw: /weight loss|pumayat|namayat|pamamayat|\bpayat\b|poor appetite|walang gana|mahinang kumain|anorexia/, self: 'wtloss',
mods: 'Eating=pagkain; Certain food=ilang pagkain; Stress=stress; Medicine=gamot',
own: `
kg! | previous and current weight | Ano po ang timbang ninyo dati at ngayon? Kailan huling nagtimbang? | What was your weight before, and now? When were you last weighed? | t | More than 5% within 6 to 12 months is significant.
cl | looser clothes or comments from others | Lumuwag po ba ang damit o sinturon, o may nakapansin? | Are your clothes or belt looser, or has anyone noticed? | y | Confirms the loss if no weights are available.
int! | intentional weight loss | Sinadya po ba ninyong magpapayat? | Were you trying to lose weight? | y | Unintentional loss needs a work-up.
app! | appetite | Kumusta po ang gana ninyong kumain? | How is your appetite? | Poor=walang gana; Normal=normal; Increased=mas magana | Loss despite good appetite suggests hyperthyroidism, diabetes or malabsorption.
meal | food intake in a typical day | Ano po ang nakakain ninyo mula umaga hanggang gabi, dati at ngayon? | What do you eat from morning to night, before and now? | t | Shows how much intake has fallen.
sat! | early fullness | Kaunti pa lang po ba, busog na agad? | Do you feel full after only a little food? | y | Suggests a gastric cause.
acc | shortage of food at home | May pagkakataon po bang kulang ang pagkain sa bahay? | Are there times when there is not enough food at home? | y | Ask kindly.
scr | previous cancer screening | Nagpa-colonoscopy, Pap smear, mammogram o PSA na po ba kayo? | Have you had a colonoscopy, Pap smear, mammogram or PSA? | t | Shows what has been excluded.`,
ask: `
cough! | Suggests TB or lung cancer.
hemoptysis! | Suggests TB or lung cancer.
fever! | Suggests infection, lymphoma or TB.
nightsweat! | Suggests TB or lymphoma.
dysphagia! | Suggests esophageal cancer.
melena! | Suggests GI malignancy.
hematochezia! | Suggests colorectal malignancy.
bowelchange! | Suggests colorectal malignancy.
jaundice! | Suggests pancreatic or hepatobiliary malignancy.
lump! | Suggests malignancy or TB.
breastlump! | Suggests breast cancer.
polyuria! | Suggests diabetes.
vagbleed! | Suggests gynecologic malignancy.
hematuria! | Suggests urinary tract malignancy.
lowmood! | Depression is a common cause.
abdpain | Suggests GI, pancreatic or mesenteric disease.
vomiting | Suggests obstruction.
diarrhea | Suggests malabsorption or hyperthyroidism.
polydipsia | Suggests diabetes.
heatint | Suggests hyperthyroidism.
palp | Suggests hyperthyroidism.
tremor | Suggests hyperthyroidism.
mouthulcer | Consider HIV or inflammatory bowel disease.
tooth | Dental problems reduce intake.
hoarse | Suggests laryngeal or lung cancer.
backpain | Consider pancreatic cancer or metastasis.
anhedonia | Depression is a common cause.`,
risk: 'i.cancer i.tb i.dm i.thyroid i.hiv i.kidney i.heart i.liver i.psych x.smoke x.alcohol x.diet m.meds f.cancer f.tb', exp: 'sick'},

fat: {t: 'Fatigue or paleness', n: 'easy fatigability', f: 'pagkapagod', kw: /fatigue|tired|pagod|pallor|namumutla|maputla|anemia/, self: 'fatigue',
ch: 'No energy=walang lakas; Sleepy=inaantok; Breathless with effort=hinihingal; Weak muscles=mahina ang kalamnan; No motivation=walang gana kumilos',
mods: 'Exertion=pagod; Rest or sleep=pahinga o tulog; Morning=umaga; End of the day=gabi; Eating=pagkain',
own: `
before! | activity tolerance before and now | Ano po ang kaya ninyong gawin dati na hindi na ngayon? | What could you do before that you cannot do now? | t | Shows how severe it is.
bleed! | any blood loss | May pagdurugo po ba, sa regla, dumi, ihi, ilong o gilagid? | Any bleeding: periods, stool, urine, nose or gums? | y | Blood loss is a leading cause of iron deficiency in adults.
cbc | previous hemoglobin or CBC | Na-CBC na po ba kayo? Ano ang hemoglobin? | Have you had a CBC? What was the hemoglobin? | t | Shows whether it is acute or chronic.
iron | iron or vitamin treatment and response | Uminom na po ba kayo ng iron o vitamins? Bumuti po ba? | Have you taken iron or vitamins? Did it help? | t | No response suggests another cause.
diet | intake of meat, fish and vegetables | Gaano po kadalas kayong kumain ng karne, isda at berdeng gulay? | How often do you eat meat, fish and green vegetables? | t | Checks iron, B12 and folate intake.
worm | walking barefoot or previous worms | Naglalakad po ba kayo nang nakayapak, o nagka-bulate na? | Do you walk barefoot, or have you had worms? | y | Hookworm causes iron deficiency.
snore | loud snoring or pauses in breathing | Malakas po ba kayong humilik, o tumitigil ang hinga sa pagtulog? | Do you snore loudly or stop breathing in sleep? | y | Suggests sleep apnea.
thal | relatives with anemia or transfusions | May kamag-anak po ba kayong anemic o laging sinasalinan ng dugo? | Do any relatives have anemia or need transfusions? | y | Thalassemia is common in Southeast Asia.`,
ask: `
chestpain! | Anemia can cause ischemia.
dyspnea! | Suggests anemia, heart or lung disease.
syncope! | Suggests severe anemia or a cardiac cause.
melena! | Suggests GI blood loss.
hematochezia! | Suggests GI blood loss.
vagbleed! | Suggests gynecologic blood loss.
wtloss! | Suggests malignancy, TB or hyperthyroidism.
fever! | Suggests infection, leukemia or lymphoma.
bruise! | With pallor, suggests bone marrow disease.
gumbleed! | With pallor, suggests leukemia or aplastic anemia.
jaundice! | Suggests hemolysis.
oliguria! | Suggests kidney disease.
lowmood! | Depression is a common cause.
palp | Suggests anemia or thyroid disease.
orthopnea | Suggests heart failure.
edema | Suggests heart, kidney or liver disease.
pica | Suggests iron deficiency.
numb | Suggests B12 deficiency.
coldint | Suggests hypothyroidism.
constipation | Suggests hypothyroidism.
heatint | Suggests hyperthyroidism.
polyuria | Suggests diabetes.
lump | Suggests lymphoma or leukemia.
nightsweat | Suggests TB or lymphoma.
insomnia | A common contributor.
anhedonia | Depression is a common cause.`,
risk: 'i.blood i.kidney i.heart i.thyroid i.dm i.cancer i.tb i.ulcer i.psych o.lmp o.flow m.meds m.nsaid m.trans m.surg x.diet x.sleep f.cancer'},

rash: {t: 'Rash or itching', n: 'rash', f: 'pantal', kw: /rash|pantal|butlig|skin lesion|makati|nangangati|itch/, self: 'rash',
ch: 'Flat red spots=patag na pula; Raised bumps=nakaumbok; Blisters=may tubig; Pus-filled=may nana; Scaly=nagbabalat; Welts=parang malaking kagat; Purple, does not fade when pressed=kulay-ube, hindi nawawala kapag diniin; Itchy=makati; Painful=masakit',
loc: 'Face=mukha; Trunk=dibdib, tiyan o likod; Arms=braso; Legs=binti; Palms or soles=palad o talampakan; Skin folds=singit o kilikili; Mouth, eyes or genitals=bibig, mata o ari; Whole body=buong katawan',
mods: 'Sunlight=araw; Heat or sweat=init o pawis; Certain food=ilang pagkain; Soap, cosmetics or metal=sabon, cosmetics o metal; Night=gabi; Antihistamine=gamot sa allergy; Steroid cream=steroid cream; Antifungal cream=gamot sa buni',
own: `
ord! | where it began and order of spread | Saan po unang lumabas, at paano kumalat araw-araw? | Where did it first appear, and how did it spread day by day? | t | The order of spread helps identify viral rashes.
evo | change in appearance | Nagbago po ba ang itsura mula noong lumabas? | Has the look changed since it appeared? | t | Tracks how the lesions evolved.
drug! | new medicine in the past two months | May bago po ba kayong gamot nitong huling dalawang buwan? Kailan sinimulan? | Any new medicine in the past two months? When was it started? | t | Allopurinol, sulfa, anticonvulsants and antibiotics are common causes.
muc! | sores in the mouth, eyes or genitals | May sugat po ba sa bibig, mata o ari? | Any sores in the mouth, eyes or genitals? | y | With fever and a new medicine, suggests Stevens-Johnson syndrome.
peel! | peeling or painful skin | Natutuklap po ba o masakit ang balat? | Is the skin peeling or painful? | y | Suggests a severe drug reaction.
swell! | swelling of the lips, face or throat | Namaga po ba ang labi, mukha o lalamunan? | Did your lips, face or throat swell? | y | Suggests anaphylaxis or angioedema.
fevr! | fever before the rash | Nilagnat po ba bago lumabas ang pantal? Ilang araw? | Was there fever before the rash? How many days? | t | The interval helps identify the infection.
cont | others with the same rash | May kasama po ba kayong may ganito rin? | Does anyone around you have it too? | y | Suggests scabies or a contagious infection.
touch | contact with a new soap, plant, metal or chemical | May bago po ba kayong sabon, halaman, alahas o kemikal na nahawakan? | Have you touched any new soap, plant, jewelry or chemical? | y | Suggests contact dermatitis.
treat | creams already applied | Ano po ang mga naipahid na ninyo? | What have you already applied? | t | Steroid creams can change how a rash looks.`,
ask: `
fever! | With a purple rash, suggests meningococcemia. With peeling, suggests a severe drug reaction.
dyspnea! | Suggests anaphylaxis.
neckstiff! | Suggests meningococcal disease.
confusion! | Suggests a severe systemic infection.
gumbleed! | Suggests low platelets.
bruise! | Suggests low platelets or vasculitis.
eyered! | Suggests measles, leptospirosis or a drug reaction.
mouthulcer! | Suggests lupus or a severe drug reaction.
jaundice! | Suggests a drug reaction with liver injury.
hematuria! | Suggests vasculitis or lupus.
headache | Suggests dengue or meningitis.
abdpain | Suggests dengue or IgA vasculitis.
jointpain | Suggests lupus, chikungunya or vasculitis.
sorethroat | Suggests scarlet fever or a viral infection.
cough | Suggests measles.
colds | Suggests a viral infection.
lump | Suggests a viral infection, HIV or a drug reaction.
itch | Night itching suggests scabies.
hairnail | Suggests psoriasis, lupus or fungal infection.
penisdc | Consider a sexually transmitted infection.
vagdc | Consider a sexually transmitted infection.
wtloss | Suggests HIV or malignancy.`,
risk: 'm.allergy m.meds m.nsaid m.herbal i.asthma i.dm i.hiv i.gout x.job x.home f.asthma', exp: 'travel sick animal flood'},

bleed: {t: 'Bruising or other bleeding', n: 'abnormal bleeding', f: 'pagdurugo o pasa', kw: /\bpasa\b|magpasa|mapasa|bruis|epistaxis|nosebleed|balinguyngoy|bleed|dugo/, self: 'bruise',
ch: 'Tiny red spots=maliliit na pulang tuldok; Large bruises=malalaking pasa; Nose=ilong; Gums=gilagid; Heavy periods=malakas na regla; Into joints or muscles=sa kasukasuan o kalamnan; After a cut or tooth extraction=pagkatapos masugatan o magpabunot',
mods: 'Minor bumps=kaunting bangga; Pressure on the site=pagdiin; Aspirin or pain relievers=aspirin o gamot sa sakit; Brushing teeth=pagsisipilyo',
own: `
sites! | all bleeding sites | Saan-saan po may pagdurugo o pasa? | Where are all the places you bleed or bruise? | t | More than one site suggests a systemic disorder.
stop! | time to stop bleeding | Gaano po katagal bago tumigil ang dugo? | How long before it stops? | t | Prolonged bleeding despite pressure is abnormal.
amt! | amount of blood lost | Gaano po karaming dugo, sa kutsara, tasa o panyo? | How much blood, in spoons, cups or handkerchiefs? | t | Estimates severity.
child | bleeding since childhood | Bata pa lang po ba, madali na kayong magdugo? | Have you bled easily since childhood? | y | Suggests an inherited disorder.
surg! | heavy bleeding after surgery, delivery or tooth extraction | Dinugo po ba kayo nang sobra pagkatapos ng operasyon, panganganak o bunot ng ngipin? | Did you bleed heavily after surgery, childbirth or a tooth extraction? | y | Past challenges are the best test of clotting.
thin! | use of aspirin, clopidogrel or a blood thinner | Umiinom po ba kayo ng aspirin, clopidogrel, warfarin o ibang pampalabnaw ng dugo? | Do you take aspirin, clopidogrel, warfarin or another blood thinner? | y | A common cause.
fam | relatives with bleeding problems | May kamag-anak po ba kayong madaling magdugo? | Do any relatives bleed easily? | y | Suggests hemophilia or von Willebrand disease.
safe! | injury caused by another person | May nanakit po ba sa inyo? Ligtas po ba kayo sa bahay? | Has anyone hurt you? Are you safe at home? | y | Ask alone and gently. If yes, tell your resident.`,
ask: `
fever! | Suggests dengue, sepsis or leukemia.
headache! | Suggests intracranial bleeding.
confusion! | Suggests intracranial bleeding.
melena! | Suggests GI bleeding.
hematemesis! | Suggests GI bleeding.
hematuria! | Suggests a systemic disorder.
epistaxis! | Suggests a platelet problem.
gumbleed! | Suggests a platelet problem.
vagbleed! | Suggests a systemic or gynecologic cause.
syncope! | Suggests major blood loss.
jaundice! | Suggests liver disease.
pallor! | Suggests blood loss or marrow disease.
wtloss! | Suggests malignancy.
lump! | Suggests leukemia or lymphoma.
jointswell! | Suggests bleeding into a joint.
abdpain! | Suggests dengue or internal bleeding.
oliguria! | Suggests thrombotic microangiopathy or shock.
nightsweat | Suggests lymphoma.
rash | Suggests vasculitis or low platelets.
nasalobs | With nosebleeds, consider a nasal or nasopharyngeal tumor.`,
risk: 'i.blood i.liver i.kidney i.cancer i.htn m.meds m.nsaid m.herbal m.trans x.alcohol x.diet o.flow f.cancer', exp: 'animal'},

dysph: {t: 'Difficulty swallowing', n: 'dysphagia', f: 'hirap sa paglunok', kw: /dysphag|swallow|lumunok|paglunok/, self: 'dysphagia',
ch: 'Food sticks=parang bumabara; Trouble starting to swallow=hirap simulan ang lunok; Painful=masakit; Coughs or chokes=nauubo o nabubulunan; Food comes back up=bumabalik ang pagkain',
loc: 'Throat=lalamunan; Mid-chest=gitna ng dibdib; Lower chest=ibaba ng dibdib',
mods: 'Solid food=matigas na pagkain; Liquids=likido; Cold drinks=malamig na inumin; Drinking water after food=pag-inom pagkatapos kumain; Repeated swallowing=paulit-ulit na lunok; Stress=stress',
own: `
what! | solids, liquids or both | Saan po kayo nahihirapan, sa kanin at karne, sa tubig, o pareho? | What is hard to swallow: rice and meat, water, or both? | Solids only=matigas lang; Solids, then liquids=matigas muna, tapos pati likido; Both from the start=pareho mula umpisa; Liquids only=likido lang | Solids first suggests a narrowing. Both from the start suggests a motility disorder.
prog2! | steady worsening | Palala po ba nang palala? | Is it getting steadily worse? | y | Suggests malignancy.
now! | what can be swallowed now | Ano pa po ang nakakayanan ninyong lunukin ngayon? | What can you still swallow now? | t | Shows how severe it is.
sal! | inability to swallow saliva | Hindi po ba ninyo malunok pati laway? | Are you unable to swallow even your saliva? | y | Suggests complete obstruction.
stuck! | food or bone stuck before onset | May nabara po bang tinik, buto o pagkain? | Did a fish bone, bone or food get stuck? | y | Suggests a foreign body.
nose! | liquid coming out of the nose | Lumalabas po ba sa ilong ang iniinom? | Does what you drink come out of your nose? | y | Suggests a neuromuscular cause.
reg | undigested food coming back up | Bumabalik po ba ang pagkain na hindi pa natutunaw? | Does undigested food come back up? | y | Suggests achalasia or a pouch.
caus! | previous swallowing of a harsh chemical | Nakainom na po ba kayo ng matapang na kemikal na panlinis? | Have you ever swallowed a harsh cleaning chemical? | y | Causes strictures. Ask privately.
pill | pills taken with little water | Umiinom po ba kayo ng gamot nang kaunti lang ang tubig? | Do you take pills with little water? | y | Suggests pill esophagitis.`,
ask: `
wtloss! | Suggests malignancy.
odynophagia! | Suggests infection, ulcer or malignancy.
hoarse! | Suggests malignancy with nerve involvement.
neckmass! | Suggests malignancy or a goiter.
hematemesis! | Suggests malignancy or esophagitis.
melena! | Suggests GI bleeding.
dyspnea! | Suggests aspiration or airway compression.
cough! | Suggests aspiration or a fistula.
fever! | Suggests a deep neck infection or aspiration pneumonia.
speech! | Suggests stroke or a neuromuscular cause.
diplopia! | Suggests myasthenia.
focal! | Suggests stroke.
chestpain! | Suggests esophageal spasm or a cardiac cause.
heartburn | Suggests reflux with a stricture.
vomiting | Consider regurgitation instead.
mouthulcer | Suggests candida or HIV.
pallor | With dysphagia, suggests iron deficiency with a web.
jointpain | Suggests scleroderma.
otalgia | Suggests throat cancer.
tremor | Suggests parkinsonism.`,
risk: 'x.smoke x.alcohol i.stroke i.cancer i.thyroid i.hiv i.ulcer m.meds m.surg f.cancer'},

cons: {t: 'Constipation', n: 'constipation', f: 'hirap sa pagdumi', kw: /constipat|hindi makadumi|pagtitibi|matigas ang dumi/, self: 'constipation',
ch: 'Hard, dry stool=matigas at tuyo; Pencil-thin stool=manipis; Straining=kailangang umire; Incomplete emptying=parang may natitira; No stool at all=walang lumalabas',
mods: 'Fiber or fruit=gulay o prutas; Water=tubig; Laxatives=pampadumi; Exercise=ehersisyo; New medicine=bagong gamot; Travel or change of routine=biyahe o pagbabago ng routine',
own: `
last! | last stool and last gas passed | Kailan po ang huling pagdumi at huling pag-utot? | When did you last pass stool and gas? | t | No gas suggests complete obstruction.
usual! | usual bowel pattern | Dati po, gaano kadalas kayong dumudumi, at ano na ngayon? | Before, how often did you pass stool, and now? | t | A new, lasting change in an older adult needs a colon work-up.
alt! | constipation alternating with diarrhea | Nagpapalit po ba ng matigas at basang dumi? | Does it alternate with loose stool? | y | Suggests colorectal malignancy or irritable bowel.
thin! | narrowing of the stool | Numipis po ba ang dumi ninyo? | Has your stool become thin? | y | Suggests a lesion in the lower colon.
lax | laxative or enema use | Ano pong pampadumi ang ginagamit, gaano kadalas, at umeepekto po ba? | What laxatives do you use, how often, and do they work? | t | Shows severity.
drug | use of iron, opioids, calcium or antidepressants | Umiinom po ba kayo ng iron, tramadol, calcium o gamot sa mental health? | Do you take iron, tramadol, calcium or psychiatric medicine? | y | Common medicine-related causes.
anal | pain, bleeding or a lump at the anus | Masakit, dumudugo o may bukol po ba sa puwit? | Any pain, bleeding or lump at the anus? | y | Suggests a fissure or hemorrhoids.
fib | daily fiber and water | Gaano po karami ang gulay, prutas at tubig ninyo sa isang araw? | How much vegetables, fruit and water do you have a day? | t | A common reversible cause.`,
ask: `
obstipation! | Suggests complete obstruction.
vomiting! | Suggests obstruction.
distension! | Suggests obstruction.
abdpain! | Colicky pain suggests obstruction.
hematochezia! | Suggests malignancy or hemorrhoids.
melena! | Suggests GI bleeding.
wtloss! | Suggests malignancy.
focal! | Suggests spinal cord disease.
saddle! | Suggests cauda equina compression.
retention! | Suggests spinal cord disease or a medicine effect.
fever! | Suggests diverticulitis or typhoid.
hernia! | Suggests an obstructed hernia.
coldint | Suggests hypothyroidism.
fatigue | Suggests anemia or hypothyroidism.
polyuria | Suggests high calcium or diabetes.
anorexia | Consider malignancy.
lowmood | Depression can cause constipation.`,
risk: 'i.cancer i.dm i.thyroid i.kidney i.stroke m.meds m.surg x.diet x.exer f.cancer o.g o.lmp'},

// Used when nothing above matches the complaint.
g: {
ch: 'Sharp or stabbing=parang tinutusok; Dull or aching=nangangalay; Burning=mahapdi; Cramping=humihilab; Throbbing=pumipintig; Pressure=mabigat',
mods: 'Movement=paggalaw; Rest=pahinga; Exertion=pagod; Eating=pagkain; Lying down=paghiga; Standing up=pagtayo; Pressing on it=pagdiin; Heat=init; Cold=lamig; Stress=stress; Lack of sleep=puyat; Medicine=gamot',
own: `
look | what can be seen, felt or measured | May nakikita, nakakapa o nasusukat po ba, tulad ng pamamaga, kulay o laki? | Is there anything you can see, feel or measure, such as swelling, color or size? | t | Turns a vague complaint into something you can follow.
part! | other body parts affected | May iba pa po bang bahagi ng katawan na apektado? | Are any other parts of your body affected? | t | Looks for a systemic disease.`,
ask: `
fever! | Suggests infection or inflammation.
wtloss! | Suggests malignancy, TB or another chronic illness.
chestpain! | Screens for a cardiac or lung emergency.
dyspnea! | Screens for a cardiac or lung emergency.
syncope! | Screens for a serious cardiac or bleeding cause.
focal! | Screens for a neurologic emergency.
confusion! | Screens for a severe illness.
melena! | Screens for bleeding.
oliguria! | Screens for dehydration or kidney injury.
bruise | Screens for a bleeding disorder.
lump | Screens for malignancy or TB.
jaundice | Screens for liver disease.
edema | Screens for heart, kidney or liver disease.
rash | Screens for a systemic disease.
jointpain | Screens for a rheumatic disease.
polyuria | Screens for diabetes.
headache | Screens for a neurologic cause.
vomiting | Shows how the illness affects the body.
lowmood | Screens for depression.`,
risk: 'i.htn i.dm i.heart i.tb i.cancer i.kidney i.liver m.meds m.allergy m.surg x.smoke x.alcohol o.lmp'}
});
