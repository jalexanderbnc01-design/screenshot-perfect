export interface IntegrationResult { ok:false; message:string; }
export async function executeIntegration(platform:string, action:string):Promise<IntegrationResult> {return {ok:false,message:`${platform}: ${action} was not executed. No authenticated service is connected.`};}
