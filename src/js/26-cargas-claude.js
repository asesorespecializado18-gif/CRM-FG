// ================= CARGAS DE CLAUDE =================
// Claude prepara archivos de cambios (fg-acciones-v1 o fg-historial-polizas-v1), los cifra con la llave pública
// de este CRM y los sube al repositorio; una GitHub Action los deja en la colección crm_cargas_claude con un
// usuario que solo puede crear ahí (no puede leer ni cambiar nada más). El administrador los revisa aquí y los
// aplica con un clic: antes se guarda un respaldo automático y todo queda en el historial de cambios.
const b64aBytes = t => Uint8Array.from(atob(t), ch => ch.charCodeAt(0));
const bytesAb64 = b => { let t = ''; new Uint8Array(b).forEach(x => t += String.fromCharCode(x)); return btoa(t); };
const pemDeSpki = spki => '-----BEGIN PUBLIC KEY-----\n' + bytesAb64(spki).match(/.{1,64}/g).join('\n') + '\n-----END PUBLIC KEY-----';
async function generarLlaveClaude(){
  const par = await crypto.subtle.generateKey({ name:'RSA-OAEP', modulusLength:3072, publicExponent:new Uint8Array([1,0,1]), hash:'SHA-256' }, true, ['encrypt','decrypt']);
  const privada = await crypto.subtle.exportKey('jwk', par.privateKey);
  const publica = pemDeSpki(await crypto.subtle.exportKey('spki', par.publicKey));
  const sesion = sesionEfectiva();
  await FB_LLAVE_CLAUDE_REF().set({ privada: JSON.stringify(privada), publica, creada: new Date().toISOString(), creadaPor: sesion ? (sesion.nombre||sesion.rol) : 'Administrador' });
  return publica;
}
async function descifrarCargaClaude(cifrado, privadaJwk){
  const llavePriv = await crypto.subtle.importKey('jwk', privadaJwk, { name:'RSA-OAEP', hash:'SHA-256' }, false, ['decrypt']);
  const llaveAes = await crypto.subtle.decrypt({ name:'RSA-OAEP' }, llavePriv, b64aBytes(cifrado.llave));
  const aes = await crypto.subtle.importKey('raw', llaveAes, { name:'AES-GCM' }, false, ['decrypt']);
  const claro = await crypto.subtle.decrypt({ name:'AES-GCM', iv: b64aBytes(cifrado.iv) }, aes, b64aBytes(cifrado.datos));
  return JSON.parse(new TextDecoder().decode(claro));
}
