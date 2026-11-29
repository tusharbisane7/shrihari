export default function EmptyState({title,detail}:{title:string,detail:string}){return <div className="empty-state"><div className="empty-symbol">✦</div><h3>{title}</h3><p>{detail}</p></div>}
