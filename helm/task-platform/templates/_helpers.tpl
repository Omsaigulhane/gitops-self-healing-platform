{{- define "task-platform.labels" -}}
app.kubernetes.io/part-of: gitops-self-healing-platform
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | quote }}
{{- end -}}

{{- define "task-platform.componentLabels" -}}
app.kubernetes.io/name: {{ .component }}
app.kubernetes.io/part-of: gitops-self-healing-platform
app.kubernetes.io/managed-by: {{ .root.Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .root.Chart.Name .root.Chart.Version | replace "+" "_" | quote }}
{{- end -}}

{{- define "task-platform.secretName" -}}
{{- if .Values.postgres.auth.createSecret -}}
task-platform-db-credentials
{{- else -}}
{{- required "postgres.auth.existingSecret is required when postgres.auth.createSecret is false" .Values.postgres.auth.existingSecret -}}
{{- end -}}
{{- end -}}
