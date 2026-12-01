ALTER TABLE agentes_ia ADD COLUMN IF NOT EXISTS pausado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER PUBLICATION supabase_realtime ADD TABLE agente_eventos;
ALTER PUBLICATION supabase_realtime ADD TABLE agente_rascunhos;
ALTER PUBLICATION supabase_realtime ADD TABLE agente_leads;
ALTER PUBLICATION supabase_realtime ADD TABLE whatsapp_messages;
