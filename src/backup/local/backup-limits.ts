export const MAX_BACKUP_BYTES=50*1024*1024;
export function assertBackupSize(bytes:number){if(bytes>MAX_BACKUP_BYTES)throw new Error("This backup exceeds the 50 MB portable backup limit.");}
