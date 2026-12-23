// Local event boundary for a future trusted Agent adapter. Never persist task content.
export function attachAgentEvents(employees,clock,target=window){
  const handler=({detail})=>{
    if(!detail||!Object.hasOwn(employees,detail.worker))return;
    employees[detail.worker].event(detail,clock(),'live');
  };
  target.addEventListener('iamboss:task',handler);
  return ()=>target.removeEventListener('iamboss:task',handler);
}
