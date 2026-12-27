export const PHOTOS={
 "Chicken Tikka (Leg)": "img/chicken-tikka-leg.webp",
 "Chicken Tikka (Chest)": "img/chicken-tikka-chest.webp",
 "Chicken Boti (plate)": "img/chicken-boti-plate.webp",
 "Malai Boti (plate)": "img/malai-boti-plate.webp",
 "Achari Boti (plate)": "img/achari-boti-plate.webp",
 "Reshmi Kabab (plate)": "img/reshmi-kabab-plate.webp",
 "Chicken Seekh Kabab (4 pc)": "img/chicken-seekh-kabab-4-pc.webp",
 "Beef Seekh Kabab (4 pc)": "img/beef-seekh-kabab-4-pc.webp",
 "Beef Behari Boti (plate)": "img/beef-behari-boti-plate.webp",
 "Gola Kabab (plate)": "img/gola-kabab-plate.webp",
 "Mutton Chops (4 pc)": "img/mutton-chops-4-pc.webp",
 "Fish Tikka (plate)": "img/fish-tikka-plate.webp",
 "Chicken Paratha Roll": "img/chicken-paratha-roll.webp",
 "Malai Boti Roll": "img/malai-boti-roll.webp",
 "Seekh Kabab Roll": "img/seekh-kabab-roll.webp",
 "Plain Naan": "img/plain-naan.webp",
 "Roghni Naan": "img/roghni-naan.webp",
 "Garlic Naan": "img/garlic-naan.webp",
 "Paratha": "img/paratha.webp",
 "Raita": "img/raita.webp",
 "Salad": "img/salad.webp",
 "Imli / Podina Chutney": "img/imli-podina-chutney.webp",
 "Soft Drink (345 ml)": "img/soft-drink-345-ml.webp",
 "Soft Drink (1.5 L)": "img/soft-drink-1-5-l.webp",
 "Mineral Water (1.5 L)": "img/mineral-water-1-5-l.webp",
 "Meethi Lassi": "img/meethi-lassi.webp"
};
// Items the shop adds or renames itself: the first rule that fits the name gives the photo, then the category.
const RULES=[
 [/water|min[ie]ral/,'mineral-water-1-5-l'],[/lassi/,'meethi-lassi'],
 [/(coke|cola|pepsi|sprite|fanta|7 ?up|dew|soft drink|drink).*\b[12](\.\d+)? ?l/,'soft-drink-1-5-l'],[/coke|cola|pepsi|sprite|fanta|7 ?up|\bdew\b|drink/,'soft-drink-345-ml'],
 [/raita/,'raita'],[/salad/,'salad'],[/imli|chutn|chatni|sous|sauce/,'imli-podina-chutney'],
 [/roll/,'chicken-paratha-roll'],[/garlic/,'garlic-naan'],[/roghni/,'roghni-naan'],[/paratha/,'paratha'],[/naan|\bnan\b|roti|kulcha/,'plain-naan'],
 [/white.*(handi|kar+a?h|kadh?ai|jalfr)|(handi|kar+a?h|kadh?ai|jalfr).*white/,'chicken-karhai-white'],[/jalfr/,'chicken-jalfrezi'],[/achari.*handi|handi.*achari/,'achari-handi'],[/handi/,'chicken-handi'],
 [/(kar+a?h|kadh?ai).*(black|pepper)|(black|pepper).*(kar+a?h|kadh?ai)/,'chicken-karhai-black-pepper'],[/(kar+a?h|kadh?ai).*red|\bred\b.*(kar+a?h|kadh?ai)/,'chicken-karhai-red'],[/(achari|butt).*(kar+a?h|kadh?ai)|ginger|jan?jer/,'lahori-karhai'],[/kar+a?h|kadh?ai/,'special-chicken-karhai'],
 [/fish|machh?li/,'fish-tikka-plate'],[/mutton|chop/,'mutton-chops-4-pc'],[/wing/,'chicken-wings'],
 [/green.*kab|kab.*green/,'green-kabab'],[/(turkish|beef|adana).*[kc][ae]b/,'beef-seekh-kabab-4-pc'],[/(reshmi|seekh|chicken).*[kc][ae]b/,'chicken-seekh-kabab-4-pc'],[/[kc][ae]b[ao]b/,'gola-kabab-plate'],
 [/malai.*boti|boti.*malai/,'malai-boti-plate'],[/achari.*boti/,'achari-boti-plate'],[/(behari|bihari|raji?a?st).*boti/,'beef-behari-boti-plate'],[/(kasturi|shah|reshmi).*boti/,'reshmi-kabab-plate'],[/sh[ei]sh|ta?wook/,'fish-tikka-plate'],[/boti/,'chicken-boti-plate'],
 [/\bleg\b|kalmi/,'chicken-tikka-leg'],[/chest|tikk?ah?/,'chicken-tikka-chest']];
const BYCAT=[[/bbq|bar ?b/,'chicken-tikka-chest'],[/desi|kar+a?h|handi/,'special-chicken-karhai'],[/naan|roti|tand/,'plain-naan'],[/drink/,'soft-drink-345-ml'],[/side|salad/,'salad']];
export const autoPhoto=(name,cat)=>{if(PHOTOS[name])return PHOTOS[name];const n=String(name||'').toLowerCase(),c=String(cat||'').toLowerCase();const r=RULES.find(x=>x[0].test(n))||BYCAT.find(x=>x[0].test(c));return r?`img/${r[1]}.webp`:''};
export const GALLERY=[...new Set([...Object.values(PHOTOS),...[...RULES,...BYCAT].map(r=>`img/${r[1]}.webp`)])];
