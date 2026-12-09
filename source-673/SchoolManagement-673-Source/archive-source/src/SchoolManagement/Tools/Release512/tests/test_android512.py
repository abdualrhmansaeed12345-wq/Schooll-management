import io
from pathlib import Path
import struct
import sys
import unittest
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import android512 as a


def store(abi='arm64-v8a', name='SchoolManagement.Mobile.dll', alignment=16384, ignore=0, descriptor=0, version=None):
    name = name.encode(); image = b'MZ_SYNTHETIC_ASSEMBLY'
    offset = 20 + 13 + 28 + 4 + len(name)
    payload = bytearray(struct.pack('<IIIII', 0x41424158, version or (0x80000003 | (a.ARCHITECTURES[abi] << 16)), 1, 1, 13)
                        + struct.pack('<QIB', 1, descriptor, ignore) + struct.pack('<IIIIIII', 0, offset, len(image), 0, 0, 0, 0)
                        + struct.pack('<I', len(name)) + name + image)
    payload_offset = 256
    strings = b'\0payload\0.shstrtab\0'
    strings_offset = payload_offset + len(payload)
    sections = (strings_offset + len(strings) + 7) & ~7
    output = bytearray(sections + 3 * 64)
    output[:16] = b'\x7fELF\x02\x01\x01' + b'\0' * 9
    struct.pack_into('<HHIQQQIHHHHHH', output, 16, 3, 183 if abi == 'arm64-v8a' else 62, 1, 0, 64, sections, 0, 64, 56, 1, 64, 3, 2)
    struct.pack_into('<IIQQQQQQ', output, 64, 1, 4, 0, 0, 0, 120, 120, alignment)
    output[payload_offset:payload_offset + len(payload)] = payload
    output[strings_offset:strings_offset + len(strings)] = strings
    struct.pack_into('<IIQQQQIIQQ', output, sections + 64, 1, 1, 0, 0, payload_offset, len(payload), 0, 0, 16, 0)
    struct.pack_into('<IIQQQQIIQQ', output, sections + 128, 9, 3, 0, 0, strings_offset, len(strings), 0, 0, 1, 0)
    return output


def archive(entries):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name, data in entries: z.writestr(name, data)
    buf.seek(0)
    return zipfile.ZipFile(buf)


class AndroidNativeGates(unittest.TestCase):
    def test_mono_payload_not_required_to_be_alloc(self):
        result = a.assembly_store(store(), 'arm64-v8a')
        self.assertTrue(result['mainAssemblyActive'])

    def test_x64_architecture_flags_validate(self):
        self.assertEqual(a.assembly_store(store('x86_64'), 'x86_64')['storeVersion'], '0x80030003')

    def test_4k_load_alignment_refused(self):
        with self.assertRaisesRegex(ValueError, '16KiB'): a.assembly_store(store(alignment=4096), 'arm64-v8a')

    def test_abi_machine_mismatch_refused(self):
        with self.assertRaisesRegex(ValueError, 'machine'): a.assembly_store(store('x86_64'), 'arm64-v8a')

    def test_store_version_mismatch_refused(self):
        with self.assertRaisesRegex(ValueError, 'version'): a.assembly_store(store(version=0x80010002), 'arm64-v8a')

    def test_index_descriptor_out_of_bounds_refused(self):
        with self.assertRaisesRegex(ValueError, 'index entry'): a.assembly_store(store(descriptor=1), 'arm64-v8a')

    def test_inactive_main_assembly_refused(self):
        with self.assertRaisesRegex(ValueError, 'inactive'): a.assembly_store(store(ignore=1), 'arm64-v8a')

    def test_missing_main_assembly_refused(self):
        with self.assertRaisesRegex(ValueError, 'missing'): a.assembly_store(store(name='Different.dll'), 'arm64-v8a')

    def test_main_data_range_out_of_bounds_refused(self):
        data = store(); struct.pack_into('<I', data, 256 + 20 + 13 + 4, 0xFFFFFF00)
        with self.assertRaisesRegex(ValueError, 'bounds'): a.assembly_store(data, 'arm64-v8a')

    def test_truncated_program_table_refused(self):
        data = store(); struct.pack_into('<Q', data, 32, len(data) - 3)
        with self.assertRaisesRegex(ValueError, 'program'): a.assembly_store(data, 'arm64-v8a')

    def test_both_known_store_formats_refused(self):
        with archive([('lib/arm64-v8a/libassembly-store.so', store()),
                      ('lib/arm64-v8a/libassemblies.arm64-v8a.blob.so', store()),
                      ('lib/x86_64/libassembly-store.so', store('x86_64'))]) as z:
            with self.assertRaisesRegex(ValueError, 'one known'): a.native(z, 'lib/')

    def test_mixed_store_formats_refused(self):
        with archive([('lib/arm64-v8a/libassembly-store.so', store()),
                      ('lib/x86_64/libassemblies.x86_64.blob.so', store('x86_64'))]) as z:
            with self.assertRaisesRegex(ValueError, 'Inconsistent'): a.native(z, 'lib/')

    def test_both_abis_blob_layout_valid(self):
        with archive([('lib/arm64-v8a/libassemblies.arm64-v8a.blob.so', store()),
                      ('lib/x86_64/libassemblies.x86_64.blob.so', store('x86_64'))]) as z:
            self.assertEqual(a.native(z, 'lib/')['nativeLibraries'], 2)

    def test_wrong_abi_set_refused(self):
        with archive([('lib/arm64-v8a/libassembly-store.so', store())]) as z:
            with self.assertRaisesRegex(ValueError, 'ABI set'): a.native(z, 'lib/')

    def test_key_file_refused(self):
        with archive([('assets/upload.p12', b'synthetic')]) as z:
            with self.assertRaisesRegex(ValueError, 'Private'): a.archive_files(z)

    def test_duplicate_case_path_refused(self):
        with archive([('assets/index.html', b'a'), ('assets/INDEX.html', b'b')]) as z:
            with self.assertRaisesRegex(ValueError, 'colliding'): a.archive_files(z)

    def test_traversal_path_refused(self):
        with archive([('assets/../outside', b'a')]) as z:
            with self.assertRaisesRegex(ValueError, 'Unsafe'): a.archive_files(z)

    def test_only_signature_metadata_excluded_from_payload(self):
        with archive([('META-INF/MANIFEST.MF', b'manifest'), ('META-INF/UPLOAD.SF', b'signature'),
                      ('META-INF/services/test', b'payload')]) as z:
            self.assertEqual(set(a.archive_files(z)), {'META-INF/services/test'})


if __name__ == '__main__':
    unittest.main()
