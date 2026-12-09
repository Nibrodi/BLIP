import re,sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from cssparse import rules
ORIG=sys.argv[1]; OUT=sys.argv[2]
L=open(ORIG).read().split('\n')  # L[i] = line i+1
def lines(a,b): return '\n'.join(L[a-1:b])
ST=L.index('<style>')+1; STE=next(i for i,x in enumerate(L) if x.startswith('</style>'))+1
css='\n'.join(L[ST:STE-1])
R,tail=rules(css); assert ''.join(R)+tail==css and tail.strip()==''
# ---------- zones ----------
Z=['tokens','shell','ui','radar','game','found','job','resume','profile','magic','onboarding','system','adaptive']
KEY={
'magic':'tjw tshint tside thint tlock fcook mcw ckv ckh ckhl ckhr b8hint b8fx mhcook dghost tqf tadv mstars tw spk zsel zarr zcur zn zdd zpop zind zbody zdl tverdict trv tjob ztile zmini zpair zper zlead zfx zdays ztabs #bq zhead zg zchg zrow zring zbars zw zline zadv zluck bqf bqs b8box b8w b8sh b8d b8q cap late ckpop ckfoot ckmore shuf deal crack mgrid mhero mstk mcard mh mtag mjobs tspread tslot tcard tback tface tsvg tm tverdict zs zres zpct zbar b8 ck ckt mfoot',
'shell':'topbar topin logo spacer coins coin me av tabs tab tabind wrap #main',
'job':'jgrid jf jopen jmeta jsec jlab jtop jm jco jchips jact jshare jwhy dbody why facts stpick letter deadbox alt more live',
'game':'tgt popf qcard',
'resume':'fb fbh fbs fx2 fbe score ring cl',
'onboarding':'#onb steps hello nav ok drop',
'profile':'invh cvp cvr cvi cvwho invf inv invl face phead fc xl dayc dline dtr dpt dsm dcp credit accs acc achs ach shop item sw price lvl lvtop lvc lvbar lvsub lvinv fhint ptabs waves wavebox wrow slots slot sbar',
'found':'dtab dtabs mtog fbento fbig fbn frg fminis fmi fdays fdc fmx mrow mrl mch salt cw lsal swk swc fnew fd fview fswipe fsi fsum info noside fart frow fbl fph fg fmore fhs fhtop fst unc flay fside fmain fp fopt dayg dayh un unseen mt fhead fhero fstats sync dot bar search sortb fbtn grid card badge meta closed board col list lrowj ltags lact tail swipe deck dcard dinfo stamp dbtns db rbar learn lrow swhint none empty sk hs stats stat',
'radar':'srch rqres need rqgo runbox rbh rspin rprog rok seeking rseek rtx hasx rticks hboost hbw rqplus nring bdot mcook mcs rtab rtabs rmr cgs rqs zones rgrid rhead rleft rright radar legend sweep scanning blip halo rcap rbtns hero where cta qbar task tck tt trw tgo lhint htop hst hlast beam peek pk pm pb btip rlab rq rqh rqg rqc rqin rqx rqok minis mini xp hi bento tile tl ts tbar hscroll nudge ni blk',
'ui':'danger cost sfree bd s t-l t-v t-p t-s bart bnr bt fic uic hrt h0 h1 btn chip chips panel f l row between lnk seg lay sh pill fav cov ib toast scrim sheet sx warn msg i3 kicker muted small',
}
PRI=['magic','job','game','resume','onboarding','profile','found','radar','shell','ui']
KF={'spin':'radar','ping':'radar','boop':'radar','bpop':'radar','beam':'radar','ring':'radar','hst':'radar','pk':'radar',
    'tgt':'game','popf':'game','qin':'game','qt':'game','sheetup':'ui','fadein':'ui','popin':'ui','dpulse':'profile','toastin':'ui','shim':'found','inr':'shell','inl':'shell'}
KS={z:set(v.split()) for z,v in KEY.items()}
def toks(sel):
    return set(re.findall(r'\.([\w-]+)',sel))|set('#'+x for x in re.findall(r'#([\w-]+)',sel))
def zsel(sel):
    t=toks(sel)
    if 'sheet' in t and 'job' in t: return 'job'
    if '#onb' in t: return 'onboarding'
    if 'rt' in t: return 'radar'
    if '#main' in t: return 'shell'
    for z in PRI:
        if t & KS[z]: return z
    return 'tokens'
def strip_comments(s): return re.sub(r'/\*.*?\*/','',s,flags=re.S)
def zrule(r):
    head=strip_comments(r[:r.index('{')]).strip()
    m=re.match(r'@(-webkit-)?keyframes\s+([\w-]+)',head)
    if m:
        n=m.group(2)
        if n in KF: return KF[n]
        for r2 in R:  # unknown keyframes: zone of the first rule that animates with it
            h2=strip_comments(r2[:r2.index('{')]).strip()
            if not h2.startswith('@') and re.search(r'animation[^;}]*\b'+re.escape(n)+r'\b',r2): return zrule(r2)
        return 'ui'
    sels=[s.strip() for s in head.split(',')]
    zs={zsel(s) for s in sels}
    if len(zs)==1: return zs.pop()
    zs-= {'tokens'}
    if len(zs)==1: return zs.pop()
    return 'ui'
out={z:[] for z in Z}; seq=[]   # seq: (idx, zone, text)
def zsplit(r):
    """rule -> [(zone, text)]; a selector list spanning zones is split into one rule per zone"""
    head_raw=r[:r.index('{')]
    head=strip_comments(head_raw).strip()
    if head.startswith('@'): return [(zrule(r),r)]
    sels=[x.strip() for x in head.split(',')]
    zs=[zsel(x) for x in sels]
    nz=[z for z in zs if z!='tokens'] or ['tokens']
    if len(set(zs))==1 or len(set(nz))==1 and 'tokens' not in zs: return [(zrule(r),r)]
    lead=head_raw[:len(head_raw)-len(head_raw.lstrip())]
    m=re.match(r'^(\s*(?:/\*.*?\*/\s*)*)',head_raw,flags=re.S); lead=m.group(1)
    body=r[r.index('{'):]
    groups={}
    for x,z in zip(sels,zs): groups.setdefault(z,[]).append(x)
    res=[];first=True
    for z,lst in groups.items():
        res.append((z,(lead if first else '\n')+','.join(lst)+body)); first=False
    return res
SYS=next((k for k,r in enumerate(R) if '/* ==== design system' in r),len(R))
ADP=next((k for k,r in enumerate(R) if '/* ==== adaptive' in r),len(R))
for i,r in enumerate(R):
    head=strip_comments(r[:r.index('{')]).strip()
    if i>=ADP:
        seq.append((i,'adaptive',r)); continue
    if i>=SYS:
        seq.append((i,'system',r)); continue
    if head.startswith('@media'):
        lead=r[:r.index('@media')]
        inner_start=r.index('{')+1
        inner=r[inner_start:-1]
        IR,it=rules(inner); assert ''.join(IR)+it==inner and it.strip()=='',(head,it)
        groups={}
        for ir in IR:
            for z,t in zsplit(ir): groups.setdefault(z,[]).append(t)
        first=True
        for z,lst in groups.items():
            txt=(lead if first else '\n')+r[len(lead):inner_start]+''.join(lst)+'}'
            first=False
            seq.append((i,z,txt))
    else:
        for z,t in zsplit(r): seq.append((i,z,t))
for i,z,t in seq: out[z].append((i,t))

TITLE={
'tokens':'Токены и база: цвета (:root), шрифты, сброс, заголовки, полосы прокрутки',
'shell':'Каркас: шапка (лого, монетки, аккаунт), нижние табы Радар/Найдено, переходы экранов',
'ui':'Общие детали: кнопки, чипы, поля, сегменты, плашки, пилюли, обложки, шторки, тост',
'radar':'Главная (вкладка Радар): радар, луч, точки, превью, задание, «Что ищет радар», бенто-плитки, свежие',
'game':'Мини-игры во время поиска: «Поймай оффер» и «Скам или норм»',
'found':'Вкладка Найдено: шапка, фильтры, галерея, список, свайпы, причины скрытия',
'job':'Карточка вакансии (шторка): факты, статусы, письмо, «Вакансия мертва», похожие',
'resume':'Резюме и разбор: кольцо балла, блоки «Что уже сильно / Что поправить», ключевые слова',
'profile':'Профиль: уровень, ачивки, магазин, аккаунты, друзья, история поисков, автопоиск',
'magic':'Вкладка Магия: таро, гороскоп, шар, печенька',
'onboarding':'Онбординг: 5 шагов знакомства, загрузка файла',
'system':'Дизайн-система (08.12): шкала шрифтов, отступы, скругления для всех зон и все слои, дописанные после неё (правки после проверки, шапка и гороскоп Магии). Идёт после зон и перебивает их',
'adaptive':'Адаптив (08.12): телефон в Telegram главный (высота экрана, вырезы, клавиатура, палец), веб с табами в шапке, пасхалки. Идёт самым последним',
}
os.makedirs(OUT+'/css',exist_ok=True)
for z in Z:
    body=''.join(t for i,t in out[z]).lstrip('\n')
    open(f'{OUT}/css/{z}.css','w').write(f'/* {TITLE[z]} */\n'+body+'\n')
print({z:len(out[z]) for z in Z})
# ---------- js ----------
M=[('state','const $='),('ui/faces','/* ---------- funny faces'),('data/jobs','/* ---------- jobs'),('radar/radars','const RADAR_PRICE'),('data/jobs','function initials('),('ui/icons','/* ---------- icons'),('economy','/* ---------- game economy'),
('radar/radar','/* ---------- radar ----------'),('magic/magic','/* ---------- magic'),('found/found','/* ---------- found'),('job/job','function liveText('),
('data/sheet-sync','function writeSheetStatus('),('data/waves','/* ---------- waves'),('found/swipe','/* ---------- hide, swipe'),
('radar/schedule','/* ---------- schedule'),('ui/sheets','/* ---------- sheets'),('job/job','let moreOpen='),
('radar/search-settings','function countryGrid('),('resume/resume','function resumeForm('),('found/filters','function renderFilters('),
('profile/profile','let ptab='),('ui/sheets','function renderSheet('),('onboarding','/* ---------- onboarding'),
('resume/files','/* ---------- files'),('resume/review','/* ---------- Claude'),('job/job','async function makeLetter('),
('radar/scan','/* ---------- scan'),('game/games','/* ---------- mini games'),('radar/scan','function paintRadar('),
('app','/* ---------- render'),('radar/skins','/* skins: their own life'),('magic/magic','/* Magic: the fortune cookie floats'),('app','function switchAcc('),('radar/tooltip','function blipTip('),('ui/mobile','/* ---------- mobile'),('events','document.addEventListener("click"'),
('data/live','const MCP_MSG='),('main','render();renderOnb();boot();')]
SC=L.index('<script>')+1; SE=L.index('</script>')+1  # 1-based
assert L[SC]=='{' and L[SE-2]=='}'
starts=[]
for f,m in M:
    hits=[i+1 for i in range(SC+1,SE-2) if L[i].startswith(m)]
    assert len(hits)==1,(f,m,hits); starts.append(hits[0])
assert starts==sorted(starts) and starts[0]==SC+2
J=[(f,starts[k],(starts[k+1]-1 if k+1<len(starts) else SE-2)) for k,(f,m) in enumerate(M)]
JT={
'state':'Состояние и константы: утилиты, ссылки, лимиты, страны, скины, уровни, ачивки, профили по умолчанию, localStorage',
'data/jobs':'Данные: как строка таблицы превращается в вакансию, статусы, архив через 3 дня, обложки',
'data/sheet-sync':'Данные: запись статусов и «Вакансия мертва/жива» в живую таблицу',
'data/waves':'Данные: волны поиска (какой запуск поймал вакансию) и история поисков',
'data/live':'Данные: загрузка jobs.json и живой таблицы, подключение возможностей claude.ai, boot()',
'ui/faces':'Мордочки вместо буквы в аватарке',
'radar/radars':'Несколько радаров: создать, переключить, удалить',
'radar/skins':'Скины радара: своя жизнь под кольцами, единорог',
'magic/magic':'Вкладка Магия: таро (свои рисунки карт), гороскоп, шар, печенька',
'ui/icons':'Иконки: 3D-набор, медали ачивок, иконки скинов, линейные иконки',
'ui/sheets':'Шторки: обёртка, открыть/закрыть, какая шторка рисуется',
'economy':'Экономика: опыт, уровни, монетки, ачивки, тост',
'app':'Отрисовка экрана целиком: render(), смена аккаунта, отметки вакансий',
'radar/radar':'Главная: радар, точки, луч, превью, правая колонка, renderRadar()',
'radar/tooltip':'Главная: маленькое превью при наведении на точку радара',
'radar/search-settings':'Главная: «Что ищет радар» — страны, должности, подсказки должностей',
'radar/schedule':'Главная: автопоиск по расписанию',
'radar/scan':'Главная: запуск поиска (задача), ожидание, scan()',
'game/games':'Мини-игры во время поиска: «Поймай оффер» и «Скам или норм»',
'found/found':'Найдено: фильтрация, карточки, renderFound()',
'found/filters':'Найдено: панель «Фильтр списка»',
'found/swipe':'Найдено: скрытие с причиной, свайпы, чему научился радар',
'job/job':'Карточка вакансии: живая ли ссылка, renderJob(), сопроводительное письмо',
'resume/resume':'Резюме: шторка «Резюме и портфолио» (вкладки Резюме и Разбор)',
'resume/files':'Резюме: чтение PDF, .docx и текста',
'resume/review':'Резюме: разбор (простой без ИИ и полный через Claude)',
'profile/profile':'Профиль: прогресс, магазин, друзья, аккаунты',
'onboarding':'Онбординг: 5 шагов',
'events':'Все клики, ввод, отправка форм, перетаскивание файлов (один общий обработчик)',
'main':'Старт приложения',
}
order=[]
for f,a,b in J:
    if f not in order: order.append(f)
jsout={f:[] for f in order}
for f,a,b in J: jsout[f].append(lines(a,b))
for f in order:
    p=f'{OUT}/js/{f}.js'; os.makedirs(os.path.dirname(p),exist_ok=True)
    open(p,'w').write(f'/* {JT[f]} */\n'+'\n'.join(jsout[f])+'\n')
# ---------- template ----------
tpl=lines(1,ST-1)+'\n<style>\n<!-- @CSS -->\n'+lines(STE,SC)+'\n{\n<!-- @JS -->\n'+lines(SE-1,len(L))
open(OUT+'/index.html','w').write(tpl)
print(order)
print('TOKENS:',[strip_comments(t[:t.index('{')]).strip() for i,t in out['tokens']])
