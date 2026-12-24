//! Length- and newline-bounded JSONL codecs for local `CyberOS` IPC.

use std::io;
use std::marker::PhantomData;

use serde::{Serialize, de::DeserializeOwned};
use tokio_util::bytes::BytesMut;
use tokio_util::codec::{Decoder, Encoder};

/// A newline-delimited JSON codec with a hard per-frame byte limit.
pub struct JsonlCodec<In, Out = In> {
    max_frame_bytes: usize,
    marker: PhantomData<fn(In) -> Out>,
}

impl<In, Out> JsonlCodec<In, Out> {
    #[must_use]
    pub const fn new(max_frame_bytes: usize) -> Self {
        Self {
            max_frame_bytes,
            marker: PhantomData,
        }
    }
}

impl<In, Out> Decoder for JsonlCodec<In, Out>
where
    In: DeserializeOwned,
{
    type Item = In;
    type Error = io::Error;

    fn decode(&mut self, src: &mut BytesMut) -> Result<Option<Self::Item>, Self::Error> {
        let Some(frame) = decode_frame(src, self.max_frame_bytes)? else {
            return Ok(None);
        };
        serde_json::from_slice(&frame)
            .map(Some)
            .map_err(|error| invalid_data(format!("invalid JSONL frame: {error}")))
    }
}

/// Extract one raw JSONL frame from a read buffer.
///
/// The returned bytes exclude the line ending and remain unchanged so a
/// protocol-specific parser can preserve its own serde and validation errors.
///
/// # Errors
/// Returns an error when the frame exceeds the configured limit or is empty.
pub fn decode_frame(
    src: &mut BytesMut,
    max_frame_bytes: usize,
) -> Result<Option<Vec<u8>>, io::Error> {
    let Some(newline) = src.iter().position(|byte| *byte == b'\n') else {
        if src.len() > max_frame_bytes {
            return Err(invalid_data("JSONL frame exceeds configured limit"));
        }
        return Ok(None);
    };
    if newline > max_frame_bytes {
        return Err(invalid_data("JSONL frame exceeds configured limit"));
    }
    let mut frame = src.split_to(newline + 1);
    frame.truncate(newline);
    if frame.last() == Some(&b'\r') {
        frame.truncate(frame.len() - 1);
    }
    if frame.is_empty() {
        return Err(invalid_data("JSONL frame is empty"));
    }
    Ok(Some(frame.to_vec()))
}

/// Encode a serializable value as one newline-terminated JSONL frame.
///
/// # Errors
/// Returns an error when serialization fails or the encoded frame exceeds the limit.
pub fn encode_frame<T: Serialize>(value: &T, max_frame_bytes: usize) -> Result<Vec<u8>, io::Error> {
    let frame = serde_json::to_vec(value)
        .map_err(|error| invalid_data(format!("could not encode JSONL frame: {error}")))?;
    if frame.len() > max_frame_bytes {
        return Err(invalid_data("JSONL frame exceeds configured limit"));
    }
    let mut encoded = Vec::with_capacity(frame.len() + 1);
    encoded.extend_from_slice(&frame);
    encoded.push(b'\n');
    Ok(encoded)
}

impl<In, Out> Encoder<Out> for JsonlCodec<In, Out>
where
    Out: Serialize,
{
    type Error = io::Error;

    fn encode(&mut self, item: Out, dst: &mut BytesMut) -> Result<(), Self::Error> {
        let frame = serde_json::to_vec(&item)
            .map_err(|error| invalid_data(format!("could not encode JSONL frame: {error}")))?;
        if frame.len() > self.max_frame_bytes {
            return Err(invalid_data("JSONL frame exceeds configured limit"));
        }
        dst.reserve(frame.len() + 1);
        dst.extend_from_slice(&frame);
        dst.extend_from_slice(b"\n");
        Ok(())
    }
}

fn invalid_data(message: impl Into<String>) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use bytes::BufMut;
    use serde::{Deserialize, Serialize};

    #[derive(Debug, PartialEq, Serialize, Deserialize)]
    struct Frame {
        value: String,
    }

    #[test]
    fn decodes_one_frame_and_leaves_following_data() {
        let mut codec = JsonlCodec::<Frame>::new(128);
        let mut bytes = BytesMut::from(&b"{\"value\":\"a\"}\n{\"value\":\"b\"}\n"[..]);
        assert_eq!(
            codec.decode(&mut bytes).unwrap(),
            Some(Frame { value: "a".into() })
        );
        assert_eq!(
            codec.decode(&mut bytes).unwrap(),
            Some(Frame { value: "b".into() })
        );
        assert!(bytes.is_empty());
    }

    #[test]
    fn rejects_frames_over_the_limit() {
        let mut codec = JsonlCodec::<Frame>::new(8);
        let mut bytes = BytesMut::new();
        bytes.put_slice(b"{\"value\":\"too long\"}\n");
        assert_eq!(
            codec.decode(&mut bytes).unwrap_err().kind(),
            io::ErrorKind::InvalidData
        );
    }

    #[test]
    fn encodes_a_newline_terminated_frame() {
        let mut codec = JsonlCodec::<Frame>::new(128);
        let mut bytes = BytesMut::new();
        codec
            .encode(Frame { value: "ok".into() }, &mut bytes)
            .unwrap();
        assert_eq!(&bytes[..], b"{\"value\":\"ok\"}\n");
    }
}
