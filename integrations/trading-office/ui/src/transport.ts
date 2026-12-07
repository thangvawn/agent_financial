/** Office API calls use the current Northstar login. No gateway key enters the browser. */
export async function simulationFetch(path:string,options:RequestInit={}):Promise<Response>{
  const token=localStorage.getItem('public-beta.session_id');
  const headers=new Headers(options.headers);
  if(token) headers.set('Authorization','Bearer '+token);
  if(options.body) headers.set('Content-Type','application/json');
  return fetch('/api/v1/public/simulation'+path,{...options,headers,cache:'no-store',signal:options.signal??AbortSignal.timeout(25000)});
}
export function officeFetch(path:string,options:RequestInit={}) { return simulationFetch('/office'+path,options); }
export class OfficeUnavailable extends Error {}

export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response: Response;
  try {
    response=await officeFetch(path,options);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new OfficeUnavailable('Chưa kết nối được Trading Office.');
  }
  if(response.status===401)throw new Error('Vui lòng đăng nhập Northstar để mở Trading Office.');
  if (response.ok) return await response.json() as T;
  const data=await response.json().catch(()=>({}));
  const message=typeof data.detail==='string'?data.detail:'Office chưa thể xử lý yêu cầu.';
  throw response.status>=500 ? new OfficeUnavailable(message) : new Error(message);
}
