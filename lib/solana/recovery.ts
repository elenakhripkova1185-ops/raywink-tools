type Draft={phase:string;createdAt?:number;pending?:unknown;configSignature?:string;poolSignature?:string};
export function unsignedDraft(d:Draft){
  return d.phase==="draft" && !d.pending && !d.configSignature && !d.poolSignature;
}
export function expiredDraft(d:Draft,now:number){
  return unsignedDraft(d) && !!d.createdAt && now-d.createdAt>=86400000;
}

export async function requireAbsentTarget(creator:string,connected:string,readTarget:()=>Promise<unknown>){
  if(creator!==connected) throw new Error("Reconnect the original creator wallet.");
  if(await readTarget()!==null) throw new Error("The launch account already exists. Reconcile the original signature before proceeding.");
}

export class PendingTransactionExpiredError extends Error {
  constructor() {
    super("The signed transaction expired.");
    this.name = "PendingTransactionExpiredError";
  }
}

const BOUNDED_SEND_ATTEMPTS = 3;


function checkCreator(creator:string, current:()=>string|undefined){
  if (!creator || creator!==current()) throw Error("Reconnect the original creator wallet.");
}

// Discard a result from a wallet that disconnected or changed during approval.
export async function signForCreator<T>(creator:string,current:()=>string|undefined,sign:()=>Promise<T>){
  checkCreator(creator,current);
  const signed=await sign();
  checkCreator(creator,current);
  return signed;
}

type Delivery={
  creator:string;
  current:()=>string|undefined;
  lastValidBlockHeight:number;
  seen:()=>Promise<boolean>;
  height:()=>Promise<number>;
  preflight:()=>Promise<unknown>;
  send:()=>Promise<unknown>;
  retryable:(error:unknown)=>boolean;
  wait:(milliseconds:number)=>Promise<void>;
};

const inFlight=new Map<string,Promise<void>>();
export function deliverOnce(signature:string,ops:Delivery){
  if(!signature)return Promise.reject(Error("Missing signature"));
  const running=inFlight.get(signature);
  if(running)return running;
  const task=Promise.resolve().then(()=>deliver(ops)).finally(()=>inFlight.delete(signature));
  inFlight.set(signature,task);
  return task;
}
async function deliver(ops:Delivery){
  for(let attempt=1;attempt<=BOUNDED_SEND_ATTEMPTS;attempt++){
    if(await ops.seen())return;
    try{
      if(await ops.height()>ops.lastValidBlockHeight)throw new PendingTransactionExpiredError();
      await ops.preflight();
      checkCreator(ops.creator,ops.current);
      await ops.send();
      return;
    }catch(error){
      if(error instanceof PendingTransactionExpiredError)throw error;
      if(await ops.seen())return;
      if(!ops.retryable(error)||attempt===BOUNDED_SEND_ATTEMPTS)throw error;
      await ops.wait(350*attempt);
    }
  }
}
