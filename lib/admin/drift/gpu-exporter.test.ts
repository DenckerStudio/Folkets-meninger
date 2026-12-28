import assert from 'node:assert/strict';
import { parseGpuSnapshotsFromPrometheus } from '@/lib/admin/drift/gpu-exporter';

const sample = `# HELP nvidia_smi_memory_used_bytes memory.used
nvidia_smi_memory_used_bytes{uuid="a"} 7.340032e+09
# HELP nvidia_smi_memory_total_bytes memory.total
nvidia_smi_memory_total_bytes{uuid="a"} 1.2884901888e+10
# HELP nvidia_smi_temperature_gpu temperature.gpu
nvidia_smi_temperature_gpu{uuid="a"} 61
nvidia_smi_gpu_info{uuid="a",name="NVIDIA GeForce RTX 3060"} 1
nvidia_smi_memory_used_bytes{uuid="b"} 4.194304e+09
nvidia_smi_memory_total_bytes{uuid="b"} 1.073741824e+10
nvidia_smi_temperature_gpu{uuid="b"} 54
nvidia_smi_gpu_info{uuid="b",name="NVIDIA GeForce RTX 3080"} 1
`;

const parsed = parseGpuSnapshotsFromPrometheus(sample);
assert.equal(parsed.length, 2);
assert.equal(parsed[0]?.name, 'NVIDIA GeForce RTX 3060');
assert.equal(parsed[0]?.vramUsedMiB, 7000);
assert.equal(parsed[0]?.temperatureC, 61);

console.log('lib/admin/drift/gpu-exporter.test.ts: ok');