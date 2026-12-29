import { getLocalDatabase } from "../local-database";
import { assertCurrencyAmount } from "@/domain/currency";
import { addSubscriptionBillingPeriod, subscriptionBillingAnchor } from "@/domain/subscription";
import { LocalRepository, timestamp, newId, assertPositiveTransactionAmount } from "./base";
import { recordLocalActivity } from "./activity";

export function subscriptionsRepository() { return new LocalRepository(getLocalDatabase().subscriptions); }
export type SubscriptionInput = Omit<import("../local-database").SubscriptionRecord,"id"|"createdAt"|"updatedAt"|"deletedAt">&{id?:string}&Partial<Pick<import("../local-database").SubscriptionRecord,"createdAt"|"updatedAt">>;
export type SubscriptionPaymentInput = Omit<import("../local-database").SubscriptionPaymentRecord,"id"|"createdAt"|"updatedAt"|"deletedAt">&{id?:string}&Partial<Pick<import("../local-database").SubscriptionPaymentRecord,"createdAt"|"updatedAt">>;
function assertSubscriptionDate(value:string,label:string){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!match)throw new Error("Enter a valid "+label+".");
 const date=new Date(Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3])));
 if(date.toISOString().slice(0,10)!==value)throw new Error("Enter a valid "+label+".");
}
export async function listLocalSubscriptions(includeDeleted=false){return new LocalRepository(getLocalDatabase().subscriptions).list(includeDeleted);}
export async function saveLocalSubscription(input:SubscriptionInput){
 const db=getLocalDatabase(),account=await db.accounts.get(input.account_id);
 if(!account||account.deletedAt||account.is_archived)throw new Error("Choose an active account.");
 if(!input.name.trim()||!Number.isFinite(input.amount)||input.amount<=0)throw new Error("Enter a valid subscription name and amount.");
 assertCurrencyAmount(input.amount,account.currency,"Subscription amount");
 if(!["weekly","monthly","quarterly","yearly"].includes(input.billing_frequency))throw new Error("Invalid billing frequency.");
 assertSubscriptionDate(input.next_billing_date,"next billing date");
 const row=await new LocalRepository(db.subscriptions).put({...input,id:input.id||newId(),billing_anchor_day:subscriptionBillingAnchor(input.next_billing_date)});
 await recordLocalActivity("subscription.created","subscription",row.id,{name:row.name});return row;
}
export async function updateLocalSubscription(id:string,patch:Partial<Omit<import("../local-database").SubscriptionRecord,"id"|"createdAt"|"updatedAt">>){
 const db=getLocalDatabase();
 const row=await db.transaction("rw",db.accounts,db.subscriptions,db.subscriptionPayments,async()=>{
 const existing=await db.subscriptions.get(id);
 if(!existing||existing.deletedAt)throw new Error("Subscription was not found.");
 if(patch.is_active===true&&!existing.is_active){const account=await db.accounts.get(patch.account_id??existing.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("Restore the linked account before resuming this subscription.");}
 if(patch.account_id){const account=await db.accounts.get(patch.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("Choose an active account.");}
 if(patch.amount!==undefined||patch.account_id!==undefined){const account=await db.accounts.get(patch.account_id??existing.account_id);if(!account||account.deletedAt)throw new Error("Choose an active account.");assertCurrencyAmount(patch.amount??existing.amount,account.currency,"Subscription amount");}
 if(patch.billing_frequency!==undefined&&!["weekly","monthly","quarterly","yearly"].includes(patch.billing_frequency))throw new Error("Invalid billing frequency.");
 if(patch.name!==undefined&&!patch.name.trim())throw new Error("Enter a subscription name.");
 if(patch.next_billing_date)assertSubscriptionDate(patch.next_billing_date,"next billing date");
 const payments=(await db.subscriptionPayments.where("subscription_id").equals(id).toArray()).filter(p=>!p.deletedAt);
 if(payments.length&&((patch.account_id&&patch.account_id!==existing.account_id)||(patch.category!==undefined&&patch.category!==existing.category)))throw new Error("Linked account and category cannot be changed after payments have been recorded.");
 const nextDate=patch.next_billing_date??existing.next_billing_date;
 const anchor=nextDate!==existing.next_billing_date?subscriptionBillingAnchor(nextDate):existing.billing_anchor_day??subscriptionBillingAnchor(nextDate);
 return new LocalRepository(db.subscriptions).update(id,{...patch,billing_anchor_day:anchor});
 });
 await recordLocalActivity(patch.is_active!==undefined?"subscription.status_updated":"subscription.updated","subscription",row.id,{name:row.name,is_active:row.is_active});return row;
}
export async function removeLocalSubscription(id:string){
 const db=getLocalDatabase(),row=await db.subscriptions.get(id);if(!row||row.deletedAt)return;
 const now=timestamp(),payments=await db.subscriptionPayments.where("subscription_id").equals(id).toArray();
 await db.transaction("rw",db.subscriptions,db.subscriptionPayments,db.transactions,async()=>{
  await db.subscriptions.put({...row,updatedAt:now,deletedAt:now});
  for(const p of payments){if(!p.deletedAt)await db.subscriptionPayments.put({...p,updatedAt:now,deletedAt:now});const linked=await db.transactions.get("subscription-payment-"+p.id);if(linked&&!linked.deletedAt)await db.transactions.put({...linked,updatedAt:now,deletedAt:now});}
 });
 await recordLocalActivity("subscription.deleted","subscription",id,{name:row.name,payments:payments.length});
}
export async function listLocalSubscriptionPayments(includeDeleted=false){return new LocalRepository(getLocalDatabase().subscriptionPayments).list(includeDeleted);}
export async function saveLocalSubscriptionPayment(subscriptionId:string,input:{user_id:string;amount:number;paid_date:string;notes:string|null;expectedBillingDate?:string;expectedUpdatedAt?:string}){
 const db=getLocalDatabase();
 assertPositiveTransactionAmount(input.amount);assertSubscriptionDate(input.paid_date,"payment date");
 // Capture the displayed cycle before taking the lock, so a concurrent click cannot pay the next cycle unintentionally.
 const selected=await db.subscriptions.get(subscriptionId);
 if(!selected||selected.deletedAt)throw new Error("Subscription not found.");
 if((input.expectedBillingDate!==undefined&&input.expectedBillingDate!==selected.next_billing_date)||(input.expectedUpdatedAt!==undefined&&input.expectedUpdatedAt!==selected.updatedAt))throw new Error("Subscription changed since this dialog opened. Close it and review the current billing cycle.");
 const payment=await db.transaction("rw",db.subscriptionPayments,db.subscriptions,db.transactions,db.accounts,async()=>{
  const subscription=await db.subscriptions.get(subscriptionId);
  if(!subscription||subscription.deletedAt||subscription.next_billing_date!==selected.next_billing_date||subscription.updatedAt!==selected.updatedAt)throw new Error("Subscription billing schedule changed. Please try again.");
  if(!subscription.is_active)throw new Error("Resume the subscription before recording a payment.");
  const account=await db.accounts.get(subscription.account_id);
  if(!account||account.deletedAt||account.is_archived)throw new Error("The linked account is unavailable. Choose an active account before recording a payment.");
  assertCurrencyAmount(input.amount,account.currency,"Subscription payment");
  if((await db.subscriptionPayments.where("subscription_id").equals(subscriptionId).toArray()).some(p=>!p.deletedAt&&p.billing_date===subscription.next_billing_date))throw new Error("This billing cycle has already been paid.");
  const billingDate=subscription.next_billing_date,anchor=subscription.billing_anchor_day??subscriptionBillingAnchor(billingDate),now=timestamp();
  const nextBillingDate=addSubscriptionBillingPeriod(billingDate,subscription.billing_frequency,anchor);
  const payment={id:newId(),user_id:input.user_id,subscription_id:subscriptionId,amount:input.amount,billing_date:billingDate,paid_date:input.paid_date,notes:input.notes,createdAt:now,updatedAt:now};
  const transaction={id:"subscription-payment-"+payment.id,account_id:subscription.account_id,transaction_type:"expense" as const,amount:payment.amount,category:subscription.category,description:"Subscription payment: "+subscription.name,transaction_date:input.paid_date,transfer_group_id:null,transfer_direction:null,createdAt:now,updatedAt:now};
  await db.subscriptionPayments.add(payment);await db.transactions.add(transaction);
  await db.subscriptions.put({...subscription,billing_anchor_day:anchor,next_billing_date:nextBillingDate,updatedAt:now});return payment;
 });
 await recordLocalActivity("subscription.payment_recorded","subscription",subscriptionId,{amount:payment.amount,payment_id:payment.id});return payment;
}
export async function removeLocalSubscriptionPayment(subscriptionId:string,paymentId:string){
 const db=getLocalDatabase();
 await db.transaction("rw",db.subscriptionPayments,db.subscriptions,db.transactions,async()=>{
  const subscription=await db.subscriptions.get(subscriptionId),payment=await db.subscriptionPayments.get(paymentId);
  if(!subscription||subscription.deletedAt)throw new Error("Subscription not found.");
  if(!payment||payment.deletedAt||payment.subscription_id!==subscriptionId)throw new Error("Payment history entry not found.");
  const anchor=subscription.billing_anchor_day??subscriptionBillingAnchor(payment.billing_date),now=timestamp();
  let nextDate=subscription.next_billing_date;
  const later=(await db.subscriptionPayments.where("subscription_id").equals(subscriptionId).toArray()).some(p=>!p.deletedAt&&p.id!==paymentId&&p.billing_date>=payment.billing_date);
  if(!later&&nextDate===addSubscriptionBillingPeriod(payment.billing_date,subscription.billing_frequency,anchor))nextDate=payment.billing_date;
  await db.subscriptionPayments.put({...payment,updatedAt:now,deletedAt:now});
  const linked=await db.transactions.get("subscription-payment-"+payment.id);if(linked&&!linked.deletedAt)await db.transactions.put({...linked,updatedAt:now,deletedAt:now});
  await db.subscriptions.put({...subscription,next_billing_date:nextDate,updatedAt:now});
 });
 await recordLocalActivity("subscription.payment_deleted","subscription",subscriptionId,{payment_id:paymentId});
}
