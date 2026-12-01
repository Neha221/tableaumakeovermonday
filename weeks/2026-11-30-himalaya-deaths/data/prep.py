import pandas as pd, json, re, sys, gzip
src=sys.argv[1]; out=sys.argv[2]
m=pd.read_csv(src+'/members.csv',low_memory=False)
p=pd.read_csv(src+'/peaks.csv')
m['expedition_role']=m.expedition_role.fillna('Unknown').str.strip()
def norm(r):
    r2=r.lower()
    fixes={'leaer':'leader'}
    r2=fixes.get(r2,r2)
    return r2[:1].upper()+r2[1:] if r!=r.title() and r2!=r.lower() else r
m['role']=m.expedition_role.replace({'Leaer':'Leader','climber':'Climber','Film team':'Film Team'})
LEAD=re.compile(r'lead|ldr|chief|captain|organi[sz]er',re.I)
MEDIA=re.compile(r'doctor|medic|film|camera|cinema|journal|report|photo|\btv\b|radio|movie|scien|research|writer|press|video',re.I)
CLIMB=re.compile(r'climb|member|guide|rope|ski|everest|lhotse|summit',re.I)
HSUP=re.compile(r'porter|cook|kitchen|\bbc\b|bc-|base|liaison|mail|staff|runner|helper|boy|worker \(cook\)',re.I)
def grp(row):
    r=row.role
    if row.hired:
        return 'Hired support & porters' if HSUP.search(r) and not re.search(r'H-A',r) or re.search(r'porter|kitchen|BC',r) else 'Hired high-altitude staff'
    if LEAD.search(r): return 'Leadership'
    if MEDIA.search(r): return 'Doctors, media & science'
    if CLIMB.search(r): return 'Climber'
    return 'Other support'
m['group']=m.apply(grp,axis=1)
print(m.groupby('group').died.agg(['count','sum','mean']))
print(m[m.group=='Hired support & porters'].role.value_counts().head(15))
print(m[m.group=='Other support'].role.value_counts().head(15))
m['citizenship']=m.citizenship.fillna('Unknown')
# raw role: keep frequent ones else 'Other'
top=m.role.value_counts()
keep=set(top[top>=20].index)|set(m[m.died].role.value_counts().pipe(lambda s:s[s>=2]).index)
m['rrole']=m.role.where(m.role.isin(keep),'Other ('+m.group+')')
def cat(col,order=None):
    vals=order or sorted(m[col].astype(str).unique(),key=lambda v:-(m[col].astype(str)==v).sum())
    idx={v:i for i,v in enumerate(vals)}
    return vals,[idx[str(v)] for v in m[col].astype(str)]
GROUPS=['Climber','Leadership','Hired high-altitude staff','Hired support & porters','Doctors, media & science','Other support']
d={}
cols={}
for c,o in [('group',GROUPS),('rrole',None),('citizenship',None),('peak_name',None),('season',['Spring','Summer','Autumn','Winter','Unknown']),('sex',None),('death_cause',None)]:
    m[c]=m[c].fillna('' if c=='death_cause' else 'Unknown')
    if c=='sex': m[c]=m[c].fillna('?')
    vals,codes=cat(c,o); d[c]=vals; cols[c]=codes
cols['year']=m.year.tolist()
cols['hired']=m.hired.astype(int).tolist()
cols['died']=m.died.astype(int).tolist()
cols['age']=m.age.fillna(-1).astype(int).tolist()
cols['dh']=m.death_height_metres.fillna(-1).astype(int).tolist()
pk=p.set_index('peak_name').height_metres.to_dict()
d['peak_height']=[int(pk.get(n,0) or 0) for n in d['peak_name']]
data={'dict':d,'cols':cols,'n':len(m)}
s=json.dumps(data,separators=(',',':'))
open(out,'w').write(s)
print(len(s), len(gzip.compress(s.encode())))
print(len(d['rrole']),len(d['citizenship']),len(d['peak_name']))
