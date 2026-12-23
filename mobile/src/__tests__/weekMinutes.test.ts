import {weekMinutes} from '../utils/dashboardStats';
test('counts only completed, dated sessions within each calendar week',()=>{
  const slots=['2026-01-01','2026-01-02','2026-01-08','2026-01-09','2026-01-15','2026-01-16',undefined,'2026-01-14']
    .map((date,i)=>({date,durationMinutes:10+i,isCompleted:i!==7}));
  expect(weekMinutes(slots as Parameters<typeof weekMinutes>[0],new Date(2026,0,15))).toEqual({current:27,prior:23,comparable:true});
});