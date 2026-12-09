/* Read-only dashboard presentation. All values come from the current school. */
(function(root,factory){
    const view=factory();
    if(typeof module==='object'&&module.exports)module.exports=view;
    else root.SchoolHomeOverview=view;
})(globalThis,function(){
    'use strict';
    const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const normal=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
    const short=new Intl.NumberFormat('ar',{notation:'compact',numberingSystem:'latn',maximumFractionDigits:1});
    const monthName=new Intl.DateTimeFormat('ar',{calendar:'gregory',month:'short',timeZone:'UTC'});
    const fmt=n=>n==null?'—':normal.format(n);
    const empty=message=>'<p class="ho-empty">'+esc(message)+'</p>';
    const bound=(key,label)=>'<strong data-sr-home-bind="'+esc(key)+'">'+esc(label)+'</strong>';
    const stamp=value=>/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?:T|$)/.test(String(value||''))?String(value).slice(0,10):'';
    function monthsOfYear(year,today){
        const start=stamp(year?.start||year?.startDate),end=stamp(year?.end||year?.endDate);
        if(!start||!end||start>end||today<start)return [];
        const cursor=new Date((today<end?today:end).slice(0,7)+'-01T12:00:00Z'),months=[];
        for(let i=0;i<6;i++){
            const key=cursor.toISOString().slice(0,7);
            if(key<start.slice(0,7))break;
            months.unshift({key,label:monthName.format(cursor)});
            cursor.setUTCMonth(cursor.getUTCMonth()-1);
        }
        return months;
    }
    function periodDate(value,year,today){
        const day=stamp(value),start=stamp(year.start||year.startDate),end=stamp(year.end||year.endDate);
        return day&&start&&end&&day>=start&&day<=end&&day<=today?day:'';
    }
    function registrationSeries(summary,requests,year,today,months){
        if(!Array.isArray(summary?.scope?.current)||!months.length)return null;
        const datesByRequest=new Map(requests.map(r=>[String(r.id),r.registrationDate])),earliest=new Map();
        for(const r of summary.scope.current){
            if(r.studentId==null)continue;
            const id=String(r.studentId),day=periodDate(r.registrationDate||datesByRequest.get(String(r.sourceRequestId))||r.enrollmentDate||r.date||r.createdAt,year,today);
            if(day&&(!earliest.has(id)||day<earliest.get(id)))earliest.set(id,day);
        }
        if(!earliest.size)return null;
        const dates=Array.from(earliest.values()).sort();
        let count=0;
        return months.map(m=>{while(count<dates.length&&dates[count].slice(0,7)<=m.key)count++;return count;});
    }
    function collectionSeries(payments,year,today,months,baseValue){
        if(!months.length||!baseValue)return null;
        const values=new Map(months.map(m=>[m.key,0]));let found=false;
        for(const r of payments){
            const key=periodDate(r.date||r.createdAt,year,today).slice(0,7);
            if(!values.has(key))continue;
            const cash=baseValue(r,r.amount??r.paid??r.value);
            if(Number.isFinite(cash)){values.set(key,values.get(key)+cash);found=true;}
        }
        return found?Array.from(values.values(),n=>Math.round(n*100)/100):null;
    }
    function dailyAttendance(records,today,yearId){
        const entries=new Map();
        for(const r of records){
            if(r.date!==today||r.studentId==null||(r.yearId!=null&&String(r.yearId)!==String(yearId)))continue;
            if(r.active===false||r.deletedAt||!r.status||['pending','قيد الانتظار'].includes(r.status))continue;
            const id=String(r.studentId),previous=entries.get(id);
            if(!previous||String(r.updatedAt||'')>=String(previous.updatedAt||''))entries.set(id,r);
        }
        let present=0,absent=0;
        for(const r of entries.values()){
            if(['حاضر','متأخر','present','late'].includes(r.status))present++;
            if(['غائب','absent'].includes(r.status))absent++;
        }
        return {marked:entries.size,present,absent};
    }
    function graph(months,values,kind,title,message){
        if(!values?.length)return empty(message);
        const top=Math.max(...values,0),bottom=Math.min(...values,0),y=n=>91-(n-bottom)/((top-bottom)||1)*70;
        const points=values.map((n,i)=>[values.length===1?178:35+i*286/(values.length-1),y(n)]);
        const line=points.map(p=>p.join(',')).join(' ');
        const grid=[21,44,68,91].map(v=>'<path class="ho-guide" d="M10 '+v+'H347"/>').join('');
        const plot=kind==='line'?'<polygon class="ho-area" points="'+points[0][0]+',91 '+line+' '+points[points.length-1][0]+',91"/><polyline class="ho-line" points="'+line+'"/>':'';
        const markers=points.map(([x,v],i)=>{
            const shape=kind==='line'?'<circle class="ho-dot" cx="'+x+'" cy="'+v+'" r="3.5"/>':'<rect class="ho-bar" x="'+(x-15)+'" y="'+Math.min(v,y(0))+'" width="30" height="'+Math.abs(v-y(0))+'" rx="3"/>';
            return '<g><title>'+esc(months[i].key+' · '+fmt(values[i]))+'</title>'+shape+'<text class="ho-point-label" x="'+x+'" y="'+(v-7)+'">'+esc(short.format(values[i]))+'</text><text class="ho-month" x="'+x+'" y="111">'+esc(months[i].label)+'</text></g>';
        }).join('');
        const description=months.map((m,i)=>m.label+' '+fmt(values[i])).join('، ');
        return '<svg class="ho-plot" viewBox="0 0 357 121" direction="ltr" role="img" aria-label="'+esc(title+'، '+description)+'">'+grid+plot+markers+'</svg>';
    }
    function registrationGraph(summary,requests,year,today){
        const months=monthsOfYear(year,today);
        return graph(months,registrationSeries(summary,requests,year,today,months),'line','عدد الطلاب المسجلين تراكميًا',summary?'لا توجد تسجيلات مؤرخة في الفترة.':'بانتظار ملخص التسجيل.');
    }
    function ring(a,loading){
        if(!a?.marked||loading)return empty(loading?'جارٍ قراءة التحضير…':'لم يُسجَّل تحضير لهذا اليوم.');
        const other=a.marked-a.present-a.absent,share=fmt(Math.round(a.present/a.marked*1000)/10);
        const series=[[a.present,'#00a4a3','حاضر ومتأخر'],[a.absent,'#e66b79','غائب'],[other,'#9eb1c6','حالات أخرى']];
        let offset=0;
        const arcs=series.filter(s=>s[0]).map(([n,color])=>{
            const length=n/a.marked*100;
            const arc='<circle cx="56" cy="56" r="43" pathLength="100" stroke="'+color+'" stroke-dasharray="'+length+' '+(100-length)+'" stroke-dashoffset="'+(-offset)+'"/>';offset+=length;return arc;
        }).join('');
        const legend=[...series.filter((s,i)=>i<2||s[0]),[a.marked,'#aab9c9','إجمالي التحضير']].map(([n,color,label])=>'<div><i style="--dot:'+color+'"></i><span>'+label+'</span><b>'+fmt(n)+'</b></div>').join('');
        return '<div class="ho-attendance"><svg viewBox="0 0 112 112" role="img" aria-label="نسبة الحضور من التحضير '+share+'%"><g transform="rotate(-90 56 56)" fill="none" stroke-width="11">'+arcs+'</g><text x="56" y="60" class="ho-percent" direction="ltr">'+share+'%</text><text x="56" y="72" class="ho-ring-note">من التحضير</text></svg><div class="ho-legend">'+legend+'</div></div>';
    }
    function panel(key,title,icon,route,body){
        return '<section class="ho-panel ho-'+key+'"><header><h2>'+icon+esc(title)+'</h2><button type="button" data-sr-route="'+esc(route)+'" aria-label="'+esc('عرض الكل، '+title)+'">عرض الكل</button></header><div data-sr-home-panel="'+key+'">'+body+'</div></section>';
    }
    function masthead(school,actor,year,date,icon){
        return '<header class="ho-hero"><div class="ho-campus" aria-hidden="true"></div><div class="ho-welcome"><span class="ho-hero-icon">'+icon+'</span><div><p>'+bound('school',school)+'</p><h1>لوحة التحكم الرئيسية</h1><p>'+bound('welcome',actor?'مرحبًا، '+actor:'مرحبًا بك')+'</p></div></div><div class="ho-date">'+bound('year-name',year||'السنة الدراسية')+bound('today-label',date)+'</div></header>';
    }
    function metric(key,title,value,icon,tone,route,note){
        return '<button type="button" class="ho-kpi ho-tone-'+tone+'" data-sr-route="'+esc(route)+'"><span class="ho-kpi-title">'+icon+esc(title)+'</span>'+bound(key,value)+'<small>'+esc(note)+'</small></button>';
    }
    return {monthsOfYear,registrationSeries,collectionSeries,dailyAttendance,registrationGraph,graph,ring,masthead,metric,panel,empty,fmt};
});
